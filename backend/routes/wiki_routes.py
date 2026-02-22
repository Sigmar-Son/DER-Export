from fastapi import APIRouter, HTTPException, Depends, Request
from fastapi.responses import FileResponse, StreamingResponse
from pathlib import Path
from typing import List, Dict, Any
from motor.motor_asyncio import AsyncIOMotorDatabase
from models.wiki import WikiDocument, WikiDocumentResponse, WikiTopic, WikiArticle
from datetime import datetime, timezone
import httpx
import uuid
import os
import fitz  # PyMuPDF
import io

router = APIRouter(prefix="/wiki", tags=["wiki"])

# Upload directory for wiki documents
WIKI_UPLOAD_DIR = Path("/app/backend/uploads/wiki")
WIKI_UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

def compress_pdf(input_path: Path, output_path: Path, quality: int = 50) -> bool:
    """Compress PDF using PyMuPDF with quality reduction"""
    try:
        doc = fitz.open(input_path)
        
        # Create new PDF with compression
        new_doc = fitz.open()
        
        for page_num in range(len(doc)):
            page = doc.load_page(page_num)
            
            # Render page as image with reduced DPI for compression
            pix = page.get_pixmap(matrix=fitz.Matrix(0.8, 0.8))  # 80% scale = smaller file
            
            # Convert to PDF page
            img_pdf = fitz.open("pdf", pix.pdf_tobytes())
            new_doc.insert_pdf(img_pdf)
            img_pdf.close()
        
        # Save compressed PDF
        new_doc.save(output_path, deflate=True, clean=True)
        new_doc.close()
        doc.close()
        
        return True
        
    except Exception as e:
        print(f"PDF compression failed: {e}")
        return False

def create_range_response(file_path: Path, range_header: str = None):
    """Create streaming response with range support for large files"""
    file_size = file_path.stat().st_size
    
    if range_header:
        # Parse range header (e.g., "bytes=0-1023")
        try:
            range_match = range_header.replace('bytes=', '').split('-')
            start = int(range_match[0]) if range_match[0] else 0
            end = int(range_match[1]) if range_match[1] else file_size - 1
            
            if start >= file_size:
                start = file_size - 1
            if end >= file_size:
                end = file_size - 1
                
            content_length = end - start + 1
            
            def range_generator():
                with open(file_path, 'rb') as f:
                    f.seek(start)
                    remaining = content_length
                    chunk_size = 64 * 1024  # 64KB chunks
                    
                    while remaining > 0:
                        chunk_size = min(chunk_size, remaining)
                        chunk = f.read(chunk_size)
                        if not chunk:
                            break
                        remaining -= len(chunk)
                        yield chunk
            
            headers = {
                'Content-Range': f'bytes {start}-{end}/{file_size}',
                'Accept-Ranges': 'bytes',
                'Content-Length': str(content_length),
                'Content-Type': 'application/pdf'
            }
            
            return StreamingResponse(
                range_generator(),
                status_code=206,
                headers=headers
            )
            
        except (ValueError, IndexError):
            pass  # Fall back to full file response
    
    # Full file response with chunked streaming
    def file_generator():
        with open(file_path, 'rb') as f:
            chunk_size = 64 * 1024  # 64KB chunks
            while True:
                chunk = f.read(chunk_size)
                if not chunk:
                    break
                yield chunk
    
    headers = {
        'Content-Length': str(file_size),
        'Accept-Ranges': 'bytes',
        'Content-Type': 'application/pdf',
        'Cache-Control': 'public, max-age=3600'
    }
    
    return StreamingResponse(file_generator(), headers=headers)

async def get_database():
    """Get database connection"""
    from server import db
    return db

@router.get("/test")
async def test_wiki_routes():
    """Test endpoint to verify routes are working"""
    return {"message": "Wiki routes are working"}

# =============================
# PDF Documents (Existing)
# =============================

@router.post("/upload-by-url")
async def upload_document_by_url(
    title: str,
    url: str,
    compress: bool = True,
    db: AsyncIOMotorDatabase = Depends(get_database)
):
    """Upload a PDF document from URL with optional compression"""
    
    try:
        # Download PDF from URL
        async with httpx.AsyncClient() as client:
            response = await client.get(url)
            if response.status_code != 200:
                raise HTTPException(status_code=400, detail="Fehler beim Herunterladen der PDF")
            
            # Validate content type
            content_type = response.headers.get('content-type', '').lower()
            if 'pdf' not in content_type:
                raise HTTPException(status_code=400, detail="Nur PDF-Dateien sind erlaubt")
        
        # Generate unique ID and filename
        doc_id = str(uuid.uuid4())
        original_filename = f"{doc_id}_original.pdf"
        compressed_filename = f"{doc_id}.pdf"
        
        original_path = WIKI_UPLOAD_DIR / original_filename
        final_path = WIKI_UPLOAD_DIR / compressed_filename
        
        # Save original PDF file
        with open(original_path, 'wb') as f:
            f.write(response.content)
        
        original_size = len(response.content)
        final_size = original_size
        compression_ratio = 0
        
        # Compress PDF if requested and file is large
        if compress and original_size > 5 * 1024 * 1024:  # Compress if > 5MB
            print(f"Compressing PDF: {original_size / (1024*1024):.2f}MB -> ", end="")
            
            if compress_pdf(original_path, final_path):
                compressed_size = final_path.stat().st_size
                compression_ratio = ((original_size - compressed_size) / original_size) * 100
                final_size = compressed_size
                
                print(f"{compressed_size / (1024*1024):.2f}MB ({compression_ratio:.1f}% reduction)")
                
                # Remove original file if compression successful
                original_path.unlink()
            else:
                print("failed, using original")
                # Use original file if compression failed
                original_path.rename(final_path)
        else:
            # Use original file without compression
            original_path.rename(final_path)
        
        # Create document record
        document_data = {
            'id': doc_id,
            'title': title,
            'file_path': str(final_path),
            'file_type': 'pdf',
            'original_size': original_size,
            'compressed_size': final_size,
            'compression_ratio': compression_ratio,
            'created_at': datetime.now(timezone.utc)
        }
        
        await db.wiki_documents.insert_one(document_data)
        
        size_info = f" (komprimiert von {original_size/(1024*1024):.1f}MB auf {final_size/(1024*1024):.1f}MB)" if compression_ratio > 0 else f" ({final_size/(1024*1024):.1f}MB)"
        
        return {
            "message": f"PDF '{title}' erfolgreich hochgeladen{size_info}", 
            "id": doc_id,
            "original_size_mb": round(original_size / (1024*1024), 2),
            "final_size_mb": round(final_size / (1024*1024), 2),
            "compression_ratio": round(compression_ratio, 1)
        }
        
    except Exception as e:
        # Clean up files if database operation failed
        for file_path in [original_path, final_path]:
            if 'file_path' in locals() and file_path.exists():
                file_path.unlink()
        raise HTTPException(status_code=500, detail=f"Fehler beim Speichern: {str(e)}")

@router.get("/documents", response_model=List[WikiDocumentResponse])
async def get_documents(db: AsyncIOMotorDatabase = Depends(get_database)):
    """Get all wiki documents"""
    
    documents = await db.wiki_documents.find({}).sort("title", 1).to_list(length=None)
    
    # Remove MongoDB _id field and format response
    response_docs = []
    for doc in documents:
        doc.pop('_id', None)
        response_docs.append(WikiDocumentResponse(**doc))
    
    return response_docs

@router.get("/documents/{doc_id}/file")
async def get_document_file(doc_id: str, request: Request, db: AsyncIOMotorDatabase = Depends(get_database)):
    """Serve PDF file with range support for efficient streaming"""
    
    document = await db.wiki_documents.find_one({'id': doc_id})
    if not document:
        raise HTTPException(status_code=404, detail="Dokument nicht gefunden")
    
    file_path = Path(document['file_path'])
    if not file_path.exists():
        raise HTTPException(status_code=404, detail="Datei nicht gefunden")
    
    # Get range header for partial content support
    range_header = request.headers.get('range')
    
    # Use optimized streaming response
    return create_range_response(file_path, range_header)

@router.delete("/documents/{doc_id}")
async def delete_document(doc_id: str, db: AsyncIOMotorDatabase = Depends(get_database)):
    """Delete a wiki document"""
    
    document = await db.wiki_documents.find_one({'id': doc_id})
    if not document:
        raise HTTPException(status_code=404, detail="Dokument nicht gefunden")
    
    # Delete file
    file_path = Path(document['file_path'])
    if file_path.exists():
        file_path.unlink()
    
    # Delete from database
    await db.wiki_documents.delete_one({'id': doc_id})
    
    return {"message": "Dokument gelöscht", "id": doc_id}
@router.put("/documents/{doc_id}")
async def rename_document(doc_id: str, payload: Dict[str, Any], db: AsyncIOMotorDatabase = Depends(get_database)):
    """Rename a wiki document"""
    
    title = payload.get("title")
    if not title:
        raise HTTPException(status_code=400, detail="Title is required")
        
    res = await db.wiki_documents.update_one({"id": doc_id}, {"$set": {"title": title}})
    if res.matched_count == 0:
        raise HTTPException(status_code=404, detail="Document not found")
        
    updated = await db.wiki_documents.find_one({"id": doc_id})
    updated.pop('_id', None)
    return WikiDocumentResponse(**updated)


# =============================
# Wiki Topics & Articles (New)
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
