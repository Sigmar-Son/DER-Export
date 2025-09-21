from fastapi import APIRouter, HTTPException, Depends, Request
from fastapi.responses import FileResponse, StreamingResponse
from pathlib import Path
from typing import List
from motor.motor_asyncio import AsyncIOMotorDatabase
from models.wiki import WikiDocument, WikiDocumentResponse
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

async def get_database():
    """Get database connection"""
    from server import db
    return db

@router.get("/test")
async def test_wiki_routes():
    """Test endpoint to verify routes are working"""
    return {"message": "Wiki routes are working"}

@router.post("/upload-by-url")
async def upload_document_by_url(
    title: str,
    url: str,
    db: AsyncIOMotorDatabase = Depends(get_database)
):
    """Upload a PDF document from URL"""
    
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
        filename = f"{doc_id}.pdf"
        file_path = WIKI_UPLOAD_DIR / filename
        
        # Save PDF file
        with open(file_path, 'wb') as f:
            f.write(response.content)
        
        # Create document record
        document_data = {
            'id': doc_id,
            'title': title,
            'file_path': str(file_path),
            'file_type': 'pdf',
            'created_at': datetime.now(timezone.utc)
        }
        
        await db.wiki_documents.insert_one(document_data)
        
        return {"message": f"PDF '{title}' erfolgreich hochgeladen", "id": doc_id}
        
    except Exception as e:
        # Clean up file if database operation failed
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
async def get_document_file(doc_id: str, db: AsyncIOMotorDatabase = Depends(get_database)):
    """Serve PDF file"""
    
    document = await db.wiki_documents.find_one({'id': doc_id})
    if not document:
        raise HTTPException(status_code=404, detail="Dokument nicht gefunden")
    
    file_path = Path(document['file_path'])
    if not file_path.exists():
        raise HTTPException(status_code=404, detail="Datei nicht gefunden")
    
    return FileResponse(
        file_path,
        media_type="application/pdf",
        headers={
            "Content-Disposition": f"inline; filename={document['title']}.pdf",
            "Cache-Control": "public, max-age=3600"
        }
    )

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