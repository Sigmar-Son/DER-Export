from fastapi import APIRouter, HTTPException, Depends, Request, UploadFile, File, Form
from fastapi.responses import FileResponse, Response
from pathlib import Path
from typing import List, Dict, Any
from motor.motor_asyncio import AsyncIOMotorDatabase
from models.wiki import WikiDocument, WikiDocumentResponse, WikiTopic, WikiArticle, WikiPage
from datetime import datetime, timezone
import uuid
import os
import shutil
import base64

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
    """Upload multiple images to create a rulebook. Stores base64 in MongoDB for persistence."""
    
    doc_id = str(uuid.uuid4())
    pages = []
    
    try:
        for idx, file in enumerate(files):
            if not file.content_type.startswith("image/"):
                continue

            file_ext = file.filename.split(".")[-1]
            page_id = str(uuid.uuid4())
            filename = f"{doc_id}_{page_id}.{file_ext}"
            
            # Read file bytes
            file_bytes = await file.read()
            
            # Save to filesystem (cache)
            file_path = WIKI_IMAGES_DIR / filename
            with open(file_path, "wb") as buffer:
                buffer.write(file_bytes)
            
            # Encode as base64 for persistent MongoDB storage
            image_b64 = base64.b64encode(file_bytes).decode("ascii")
            
            page_dict = {
                "id": page_id,
                "file_path": str(filename),
                "order": idx,
                "created_at": datetime.now(timezone.utc),
                "image_data": image_b64,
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
        
    except Exception as e:
        print(f"Upload error: {e}")
        raise HTTPException(status_code=500, detail=f"Fehler beim Upload: {str(e)}")

@router.get("/documents")
async def get_documents(db: AsyncIOMotorDatabase = Depends(get_database)):
    """Get all rulebooks. Also backfills image_data into MongoDB for old filesystem-only images."""
    documents = await db.wiki_documents.find({}).sort("title", 1).to_list(length=None)
    response_docs = []
    for doc in documents:
        doc.pop('_id', None)
        if 'pages' not in doc: 
            doc['pages'] = []
        
        # Backfill: If pages lack image_data but file exists on disk, store base64 in DB
        needs_update = False
        for page in doc.get('pages', []):
            if not page.get('image_data'):
                fp = WIKI_IMAGES_DIR / page.get('file_path', '')
                if fp.exists():
                    try:
                        img_b64 = base64.b64encode(fp.read_bytes()).decode("ascii")
                        page['image_data'] = img_b64
                        page['content_type'] = 'image/jpeg'
                        needs_update = True
                    except Exception:
                        pass
        
        if needs_update and doc.get('id'):
            await db.wiki_documents.update_one(
                {"id": doc["id"]},
                {"$set": {"pages": doc["pages"]}}
            )
        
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
    """Serve a wiki image. Checks filesystem first, falls back to MongoDB base64 storage."""
    # 1. Try filesystem (fast cache)
    file_path = WIKI_IMAGES_DIR / filename
    if file_path.exists():
        return FileResponse(file_path)
    
    # 2. Fallback: Restore from MongoDB base64 data
    doc = await db.wiki_documents.find_one(
        {"pages.file_path": filename},
        {"pages.$": 1}
    )
    if doc and doc.get("pages"):
        page = doc["pages"][0]
        image_data = page.get("image_data")
        if image_data:
            img_bytes = base64.b64decode(image_data)
            content_type = page.get("content_type", "image/jpeg")
            # Re-save to filesystem for next time
            try:
                WIKI_IMAGES_DIR.mkdir(parents=True, exist_ok=True)
                with open(file_path, "wb") as f:
                    f.write(img_bytes)
            except Exception:
                pass
            return Response(content=img_bytes, media_type=content_type)
    
    raise HTTPException(status_code=404, detail="Bild nicht gefunden")

@router.put("/documents/{doc_id}")
async def rename_document(doc_id: str, payload: Dict[str, Any], db: AsyncIOMotorDatabase = Depends(get_database)):
    """Rename a rulebook"""
    title = payload.get("title")
    if not title:
        raise HTTPException(status_code=400, detail="Title is required")
        
    res = await db.wiki_documents.update_one({"id": doc_id}, {"$set": {"title": title}})
    if res.matched_count == 0:
        raise HTTPException(status_code=404, detail="Document not found")
        
    updated = await db.wiki_documents.find_one({"id": doc_id})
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
    target = await db.wiki_documents.find_one({"id": doc_id})
    if not source or not target:
        raise HTTPException(status_code=404, detail="Document not found")
    
    existing_pages = target.get("pages", [])
    new_pages = source.get("pages", [])
    # Adjust order for appended pages
    max_order = max((p.get("order", 0) for p in existing_pages), default=-1)
    for i, p in enumerate(new_pages):
        p["order"] = max_order + 1 + i
    
    merged = existing_pages + new_pages
    await db.wiki_documents.update_one({"id": doc_id}, {"$set": {"pages": merged}})
    
    # Delete the source document (it was a temp upload)
    await db.wiki_documents.delete_one({"id": source_id})
    
    return {"ok": True, "totalPages": len(merged)}

@router.delete("/documents/{doc_id}")
async def delete_document(doc_id: str, db: AsyncIOMotorDatabase = Depends(get_database)):
    """Delete a rulebook and its images"""
    document = await db.wiki_documents.find_one({'id': doc_id})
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
