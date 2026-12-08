from fastapi import APIRouter, HTTPException, Depends, Request, UploadFile, File, Form
from fastapi.responses import FileResponse, Response, StreamingResponse
from pathlib import Path
from typing import List, Dict, Any
from motor.motor_asyncio import AsyncIOMotorDatabase
from models.wiki import WikiDocument, WikiDocumentResponse, WikiTopic, WikiArticle, WikiPage
from datetime import datetime, timezone
import uuid
import os
import shutil
import base64
import asyncio
import logging
from services.storage_service import put_object, get_object_stream, APP_NAME as STORAGE_APP

logger = logging.getLogger(__name__)
NO_IMAGE_DATA = {"_id": 0, "pages.image_data": 0}

router = APIRouter(prefix="/wiki", tags=["wiki"])

# Upload directory for wiki images
WIKI_IMAGES_DIR = Path("/app/backend/uploads/wiki/images")
WIKI_IMAGES_DIR.mkdir(parents=True, exist_ok=True)

async def get_database():
    """Get database connection"""
    from server import db
    return db

@router.get("/test")
async def test_wiki_routes():
    """Test endpoint to verify routes are working"""
    return {"message": "Wiki routes are working"}

# =============================
# Image Galleries (Rulebooks)
# =============================

@router.post("/rulebooks")
async def create_rulebook(
    title: str = Form(...),
    files: List[UploadFile] = File(...),
    db: AsyncIOMotorDatabase = Depends(get_database)
):
    """Upload multiple images to create a rulebook. Images go to object storage."""
    
    doc_id = str(uuid.uuid4())
    pages = []
    
    try:
        for idx, file in enumerate(files):
            if not file.content_type.startswith("image/"):
                continue

            file_ext = file.filename.split(".")[-1]
            page_id = str(uuid.uuid4())
            filename = f"{doc_id}_{page_id}.{file_ext}"
            
            file_bytes = await file.read()
            stored = await asyncio.to_thread(put_object, f"{STORAGE_APP}/wiki/{filename}", file_bytes, file.content_type)
            page_dict = {
                "id": page_id,
                "file_path": str(filename),
                "order": idx,
                "created_at": datetime.now(timezone.utc),
                "storage_path": stored["path"],
                "size": stored.get("size", len(file_bytes)),
                "content_type": file.content_type,
            }
            pages.append(page_dict)
            
        if not pages:
            raise HTTPException(status_code=400, detail="Keine gültigen Bilder hochgeladen")
            
        document_data = {
            'id': doc_id,
            'title': title,
            'pages': pages,
            'file_type': 'image_gallery',
            'created_at': datetime.now(timezone.utc)
        }
        
        await db.wiki_documents.insert_one(document_data)
        
        # Build response without image_data (too large for JSON response)
        resp_pages = [{"id": p["id"], "file_path": p["file_path"], "order": p["order"], "created_at": p["created_at"]} for p in pages]
        resp = {
            'id': doc_id,
            'title': title,
            'pages': resp_pages,
            'file_type': 'image_gallery',
            'created_at': document_data['created_at']
        }
        return resp
        
    except HTTPException:
        raise
    except Exception as e:
        print(f"Upload error: {e}")
        raise HTTPException(status_code=500, detail=f"Fehler beim Upload: {str(e)}")

@router.get("/documents")
async def get_documents(db: AsyncIOMotorDatabase = Depends(get_database)):
    """Get all rulebooks (metadata only — never loads image bytes)."""
    documents = await db.wiki_documents.find({}, NO_IMAGE_DATA).sort("title", 1).to_list(length=None)
    response_docs = []
    for doc in documents:
        # Build response without image_data
        clean_pages = []
        for p in doc.get('pages', []):
            clean_pages.append({
                "id": p.get("id", ""),
                "file_path": p.get("file_path", ""),
                "order": p.get("order", 0),
                "created_at": p.get("created_at", datetime.now(timezone.utc)),
            })
        
        response_docs.append({
            "id": doc.get("id", ""),
            "title": doc.get("title", ""),
            "pages": clean_pages,
            "file_type": doc.get("file_type", "image_gallery"),
            "created_at": doc.get("created_at", datetime.now(timezone.utc)),
        })
    return response_docs

@router.get("/images/{filename}")
async def get_wiki_image(filename: str, db: AsyncIOMotorDatabase = Depends(get_database)):
    """Serve a wiki image from object storage; migrates legacy base64/disk images on first access."""
    meta = await db.wiki_documents.find_one({"pages.file_path": filename}, {"_id": 0, "id": 1, "pages.$": 1})
    page = (meta or {}).get("pages", [None])[0]
    if not page:
        raise HTTPException(status_code=404, detail="Bild nicht gefunden")
    if not page.get("storage_path"):
        page = await migrate_page(db, meta["id"], page["id"])
        if not page:
            raise HTTPException(status_code=404, detail="Bild nicht gefunden")
    chunks, _ = await asyncio.to_thread(get_object_stream, page["storage_path"])
    return StreamingResponse(chunks, media_type=page.get("content_type") or "image/jpeg", headers={"Cache-Control": "public, max-age=86400"})


async def migrate_page(db, doc_id: str, page_id: str):
    """Move one legacy page (base64 in Mongo or file on disk) to object storage and drop image_data."""
    doc = await db.wiki_documents.find_one({"id": doc_id}, {"_id": 0, "pages": {"$elemMatch": {"id": page_id}}})
    page = (doc or {}).get("pages", [None])[0]
    if not page:
        return None
    if page.get("storage_path"):
        return page
    data = base64.b64decode(page["image_data"]) if page.get("image_data") else None
    disk = WIKI_IMAGES_DIR / page.get("file_path", "_none_")
    if data is None and disk.exists():
        data = disk.read_bytes()
    if data is None:
        return None
    content_type = page.get("content_type") or "image/jpeg"
    stored = await asyncio.to_thread(put_object, f"{STORAGE_APP}/wiki/{page['file_path']}", data, content_type)
    await db.wiki_documents.update_one(
        {"id": doc_id, "pages.id": page_id},
        {"$set": {"pages.$.storage_path": stored["path"], "pages.$.size": stored.get("size", len(data)), "pages.$.content_type": content_type},
         "$unset": {"pages.$.image_data": ""}})
    return {**page, "storage_path": stored["path"], "content_type": content_type}


async def migrate_all_wiki_images(db):
    """Background one-time migration; processes one page at a time to keep memory low."""
    migrated = 0
    async for doc in db.wiki_documents.find({}, {"_id": 0, "id": 1, "pages.id": 1, "pages.storage_path": 1}):
        for page in doc.get("pages", []):
            if page.get("storage_path"):
                continue
            try:
                if await migrate_page(db, doc["id"], page["id"]):
                    migrated += 1
            except Exception as e:
                logger.warning(f"Wiki image migration failed for {page.get('id')}: {e}")
    if migrated:
        logger.info(f"Migrated {migrated} wiki images to object storage")

@router.put("/documents/{doc_id}")
async def rename_document(doc_id: str, payload: Dict[str, Any], db: AsyncIOMotorDatabase = Depends(get_database)):
    """Rename a rulebook"""
    title = payload.get("title")
    if not title:
        raise HTTPException(status_code=400, detail="Title is required")
        
    res = await db.wiki_documents.update_one({"id": doc_id}, {"$set": {"title": title}})
    if res.matched_count == 0:
        raise HTTPException(status_code=404, detail="Document not found")
        
    updated = await db.wiki_documents.find_one({"id": doc_id}, NO_IMAGE_DATA)
    updated.pop('_id', None)
    if 'pages' not in updated: updated['pages'] = []
    clean_pages = [{"id": p.get("id",""), "file_path": p.get("file_path",""), "order": p.get("order",0), "created_at": p.get("created_at")} for p in updated.get("pages",[])]
    return {"id": updated["id"], "title": updated["title"], "pages": clean_pages, "file_type": updated.get("file_type","image_gallery"), "created_at": updated.get("created_at")}

@router.post("/documents/{doc_id}/pages")
async def merge_pages(doc_id: str, payload: Dict[str, Any], db: AsyncIOMotorDatabase = Depends(get_database)):
    """Merge pages from a source document into the target document, then delete source."""
    source_id = payload.get("sourceDocId")
    if not source_id:
        raise HTTPException(status_code=400, detail="sourceDocId required")
    
    source = await db.wiki_documents.find_one({"id": source_id})
    target = await db.wiki_documents.find_one({"id": doc_id}, NO_IMAGE_DATA)
    if not source or not target:
        raise HTTPException(status_code=404, detail="Document not found")
    
    existing_pages = target.get("pages", [])
    new_pages = source.get("pages", [])
    # Adjust order for appended pages
    max_order = max((p.get("order", 0) for p in existing_pages), default=-1)
    for i, p in enumerate(new_pages):
        p["order"] = max_order + 1 + i
    
    merged = existing_pages + new_pages
    await db.wiki_documents.update_one({"id": doc_id}, {"$push": {"pages": {"$each": new_pages}}})
    
    # Delete the source document (it was a temp upload)
    await db.wiki_documents.delete_one({"id": source_id})
    
    return {"ok": True, "totalPages": len(merged)}

@router.delete("/documents/{doc_id}")
async def delete_document(doc_id: str, db: AsyncIOMotorDatabase = Depends(get_database)):
    """Delete a rulebook and its images"""
    document = await db.wiki_documents.find_one({'id': doc_id}, NO_IMAGE_DATA)
    if not document:
        raise HTTPException(status_code=404, detail="Dokument nicht gefunden")
    
    # Delete image files
    if 'pages' in document:
        for page in document['pages']:
            # Handle both dict and object (if pydantic) - coming from mongo it's dict
            file_name = page.get('file_path') if isinstance(page, dict) else page.file_path
            if file_name:
                file_path = WIKI_IMAGES_DIR / file_name
                if file_path.exists():
                    try:
                        file_path.unlink()
                    except Exception as e:
                        print(f"Error deleting file {file_path}: {e}")

    # Delete from database
    await db.wiki_documents.delete_one({'id': doc_id})
    return {"message": "Regelwerk gelöscht", "id": doc_id}

# =============================
# Wiki Topics & Articles
# =============================

@router.get("/topics", response_model=List[WikiTopic])
async def get_topics(db: AsyncIOMotorDatabase = Depends(get_database)):
    topics = await db.wiki_topics.find({}).sort("order", 1).to_list(length=None)
    return [WikiTopic(**t) for t in topics]

@router.post("/topics", response_model=WikiTopic)
async def create_topic(topic: WikiTopic, db: AsyncIOMotorDatabase = Depends(get_database)):
    doc = topic.dict()
    await db.wiki_topics.insert_one(doc)
    return topic

@router.delete("/topics/{topic_id}")
async def delete_topic(topic_id: str, db: AsyncIOMotorDatabase = Depends(get_database)):
    res = await db.wiki_topics.delete_one({"id": topic_id})
    if res.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Topic not found")
    # Delete associated articles
    await db.wiki_articles.delete_many({"topic_id": topic_id})
    return {"message": "Topic deleted"}

@router.get("/topics/{topic_id}/articles", response_model=List[WikiArticle])
async def get_articles(topic_id: str, db: AsyncIOMotorDatabase = Depends(get_database)):
    articles = await db.wiki_articles.find({"topic_id": topic_id}).sort("order", 1).to_list(length=None)
    return [WikiArticle(**a) for a in articles]

@router.post("/articles", response_model=WikiArticle)
async def create_article(article: WikiArticle, db: AsyncIOMotorDatabase = Depends(get_database)):
    doc = article.dict()
    await db.wiki_articles.insert_one(doc)
    return article

@router.put("/articles/{article_id}", response_model=WikiArticle)
async def update_article(article_id: str, payload: Dict[str, Any], db: AsyncIOMotorDatabase = Depends(get_database)):
    update_data = {k: v for k, v in payload.items() if k in WikiArticle.__fields__}
    update_data["updated_at"] = datetime.now(timezone.utc)
    
    res = await db.wiki_articles.update_one({"id": article_id}, {"$set": update_data})
    if res.matched_count == 0:
        raise HTTPException(status_code=404, detail="Article not found")
        
    updated = await db.wiki_articles.find_one({"id": article_id})
    return WikiArticle(**updated)

@router.delete("/articles/{article_id}")
async def delete_article(article_id: str, db: AsyncIOMotorDatabase = Depends(get_database)):
    res = await db.wiki_articles.delete_one({"id": article_id})
    if res.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Article not found")
    return {"message": "Article deleted"}
