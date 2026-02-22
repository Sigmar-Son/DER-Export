from fastapi import APIRouter, HTTPException, Depends, Request, UploadFile, File, Form
from fastapi.responses import FileResponse
from pathlib import Path
from typing import List, Dict, Any
from motor.motor_asyncio import AsyncIOMotorDatabase
from models.wiki import WikiDocument, WikiDocumentResponse, WikiTopic, WikiArticle, WikiPage
from datetime import datetime, timezone
import uuid
import os
import shutil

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
    """Upload multiple images to create a rulebook"""
    
    doc_id = str(uuid.uuid4())
    pages = []
    
    try:
        for idx, file in enumerate(files):
            # Validate content type
            if not file.content_type.startswith("image/"):
                continue # Skip non-images
                
            # Generate filename
            file_ext = file.filename.split(".")[-1]
            page_id = str(uuid.uuid4())
            filename = f"{doc_id}_{page_id}.{file_ext}"
            file_path = WIKI_IMAGES_DIR / filename
            
            # Save file
            with open(file_path, "wb") as buffer:
                shutil.copyfileobj(file.file, buffer)
                
            pages.append(WikiPage(
                id=page_id,
                file_path=str(filename), # Store only filename relative to image dir
                order=idx
            ))
            
        if not pages:
            raise HTTPException(status_code=400, detail="Keine gültigen Bilder hochgeladen")
            
        document_data = {
            'id': doc_id,
            'title': title,
            'pages': [p.dict() for p in pages],
            'file_type': 'image_gallery',
            'created_at': datetime.now(timezone.utc)
        }
        
        await db.wiki_documents.insert_one(document_data)
        
        # Return response compatible model
        document_data.pop('_id', None)
        return WikiDocumentResponse(**document_data)
        
    except Exception as e:
        print(f"Upload error: {e}")
        raise HTTPException(status_code=500, detail=f"Fehler beim Upload: {str(e)}")

@router.get("/documents", response_model=List[WikiDocumentResponse])
async def get_documents(db: AsyncIOMotorDatabase = Depends(get_database)):
    """Get all rulebooks"""
    documents = await db.wiki_documents.find({}).sort("title", 1).to_list(length=None)
    response_docs = []
    for doc in documents:
        doc.pop('_id', None)
        # Ensure compatibility with old PDF docs if any exist (though user asked to delete them)
        if 'pages' not in doc: 
            doc['pages'] = []
        response_docs.append(WikiDocumentResponse(**doc))
    return response_docs

@router.get("/images/{filename}")
async def get_wiki_image(filename: str):
    """Serve a wiki image"""
    file_path = WIKI_IMAGES_DIR / filename
    if not file_path.exists():
        raise HTTPException(status_code=404, detail="Bild nicht gefunden")
    return FileResponse(file_path)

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
    return WikiDocumentResponse(**updated)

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
