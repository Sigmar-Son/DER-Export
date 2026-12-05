from fastapi import APIRouter, UploadFile, File, HTTPException, Depends
from fastapi.responses import FileResponse, Response
from pathlib import Path
import shutil
import os
import uuid
import base64
from typing import Dict, List
from motor.motor_asyncio import AsyncIOMotorClient, AsyncIOMotorDatabase
from models.session import Session
from datetime import datetime, timezone

UPLOAD_DIR = Path(__file__).resolve().parent.parent / 'uploads' / 'character'
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

router = APIRouter(prefix="/character", tags=["character"]) 

BASE_SHEET_PATH = UPLOAD_DIR / 'base.pdf'

# Database dependency
async def get_database() -> AsyncIOMotorDatabase:
    mongo_url = os.environ['MONGO_URL']
    client = AsyncIOMotorClient(mongo_url)
    db = client[os.environ['DB_NAME']]
    return db

async def _store_base_pdf(file_bytes: bytes, db: AsyncIOMotorDatabase):
    """Store base PDF in MongoDB for persistence across deploys"""
    b64 = base64.b64encode(file_bytes).decode("ascii")
    await db.app_assets.update_one(
        {"key": "base_character_sheet"},
        {"$set": {"key": "base_character_sheet", "data": b64, "content_type": "application/pdf"}},
        upsert=True
    )

async def _get_base_pdf(db: AsyncIOMotorDatabase) -> bytes:
    """Get base PDF from filesystem cache or MongoDB"""
    if BASE_SHEET_PATH.exists():
        return BASE_SHEET_PATH.read_bytes()
    doc = await db.app_assets.find_one({"key": "base_character_sheet"})
    if doc and doc.get("data"):
        return base64.b64decode(doc["data"])
    return None

@router.post("/base", response_model=Dict[str, str])
async def upload_base_character_sheet(file: UploadFile = File(...), db: AsyncIOMotorDatabase = Depends(get_database)):
    if file.content_type != 'application/pdf':
        raise HTTPException(status_code=400, detail="Nur PDF-Dateien sind erlaubt.")
    try:
        file_bytes = await file.read()
        await _store_base_pdf(file_bytes, db)
        return {"message": "Basis-Charakterbogen hochgeladen"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Fehler beim Hochladen: {str(e)}")

@router.post("/base/by-url", response_model=Dict[str, str])
async def set_base_by_url(payload: Dict[str, str], db: AsyncIOMotorDatabase = Depends(get_database)):
    import httpx
    url = payload.get('url')
    if not url:
        raise HTTPException(status_code=400, detail="url fehlt")
    try:
        async with httpx.AsyncClient(timeout=30) as client:
            r = await client.get(url)
            r.raise_for_status()
            await _store_base_pdf(r.content, db)
        return {"message": "Basis-Charakterbogen gesetzt"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Fehler beim Setzen der Basis: {str(e)}")


# Removed user-specific PDF copy endpoints - using universal background with overlay only

# =========================
# Mapping (extract from fillable PDF and store)
# =========================

@router.post("/mapping/import", response_model=Dict)
async def import_mapping(payload: Dict[str, str], db: AsyncIOMotorDatabase = Depends(get_database)):
    import httpx
    from pypdf import PdfReader
    url = payload.get('url')
    if not url:
        raise HTTPException(status_code=400, detail="url fehlt")
    try:
        async with httpx.AsyncClient(timeout=30) as client:
            r = await client.get(url)
            r.raise_for_status()
            tmp = UPLOAD_DIR / "__mapping_src.pdf"
            tmp.write_bytes(r.content)
        reader = PdfReader(str(tmp))
        mapping = []
        for page_index, page in enumerate(reader.pages):
            page_w = float(page.mediabox.width)
            page_h = float(page.mediabox.height)
            annots = page.get('/Annots') or []
            for annot_ref in annots:
                try:
                    annot = annot_ref.get_object()
                    subtype = annot.get('/Subtype')
                    if str(subtype) != '/Widget':
                        continue
                    rect = annot.get('/Rect')
                    if not rect:
                        continue
                    name = None
                    if annot.get('/T'):
                        name = str(annot.get('/T'))
                    else:
                        parent = annot.get('/Parent')
                        if parent and parent.get('/T'):
                            name = str(parent.get('/T'))
                    if not name:
                        continue
                    ftype = 'text'
                    parent = annot.get('/Parent') or annot
                    ft = parent.get('/FT')
                    if str(ft) == '/Btn':
                        ff = parent.get('/Ff') or 0
                        ftype = 'radio' if (int(ff) & (1 << 15)) else 'checkbox'
                    elif str(ft) == '/Tx':
                        ftype = 'text'
                    else:
                        ftype = 'text'
                    mapping.append({
                        'name': name,
                        'type': ftype,
                        'pageIndex': page_index,
                        'rect': [float(rect[0]), float(rect[1]), float(rect[2]), float(rect[3])],
                        'pageWidth': page_w,
                        'pageHeight': page_h,
                    })
                except Exception:
                    continue
        doc = {
            'id': 'default',
            'sourceUrl': url,
            'createdAt': datetime.now(timezone.utc).isoformat(),
            'mapping': mapping
        }
        await db.character_field_mapping.update_one({'id': 'default'}, {'$set': doc}, upsert=True)
        return {'imported': len(mapping)}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Fehler beim Mapping-Import: {str(e)}")

@router.get("/mapping", response_model=Dict)
async def get_mapping(db: AsyncIOMotorDatabase = Depends(get_database)):
    doc = await db.character_field_mapping.find_one({'id': 'default'})
    if not doc:
        return {'id': 'default', 'mapping': []}
    doc.pop('_id', None)
    return doc

# =========================
# Overlay values (per player) – replaces per-player PDFs
# =========================

@router.get("/overlay/{session_id}/{player_id}", response_model=Dict)
async def get_overlay(session_id: str, player_id: str, db: AsyncIOMotorDatabase = Depends(get_database)):
    doc = await db.character_overlay.find_one({'sessionId': session_id, 'playerId': player_id})
    if not doc:
        # initialize empty overlay
        now = datetime.now(timezone.utc).isoformat()
        doc = {'sessionId': session_id, 'playerId': player_id, 'values': {}, 'createdAt': now, 'updatedAt': now}
        await db.character_overlay.insert_one(doc)
    doc.pop('_id', None)
    return doc

@router.put("/overlay/{session_id}/{player_id}", response_model=Dict)
async def update_overlay(session_id: str, player_id: str, payload: Dict, db: AsyncIOMotorDatabase = Depends(get_database)):
    values = payload.get('values', {})
    now = datetime.now(timezone.utc).isoformat()
    res = await db.character_overlay.find_one_and_update(
        {'sessionId': session_id, 'playerId': player_id},
        {'$set': {'values': values, 'updatedAt': now}},
        upsert=True, return_document=True
    )
    if res and '_id' in res:
        res.pop('_id', None)
    return res or {'sessionId': session_id, 'playerId': player_id, 'values': values, 'updatedAt': now}

# =========================
# Notes endpoints (parchment pages)
# =========================

@router.get("/notes/{session_id}/{player_id}", response_model=List[Dict])
async def get_notes(session_id: str, player_id: str, db: AsyncIOMotorDatabase = Depends(get_database)):
    """Get all notes/parchment pages for a player in a session"""
    notes = await db.character_notes.find({'sessionId': session_id, 'playerId': player_id}).sort('createdAt', 1).to_list(length=None)
    for note in notes:
        note.pop('_id', None)
    return notes

@router.post("/notes/{session_id}/{player_id}", response_model=Dict)
async def create_note(session_id: str, player_id: str, db: AsyncIOMotorDatabase = Depends(get_database)):
    """Create a new note/parchment page for a player"""
    now = datetime.now(timezone.utc).isoformat()
    note = {
        'id': str(uuid.uuid4()),
        'sessionId': session_id,
        'playerId': player_id,
        'content': '',
        'createdAt': now,
        'updatedAt': now
    }
    await db.character_notes.insert_one(note)
    note.pop('_id', None)
    return note

@router.put("/notes/{session_id}/{player_id}/{note_id}", response_model=Dict)
async def update_note(session_id: str, player_id: str, note_id: str, payload: Dict, db: AsyncIOMotorDatabase = Depends(get_database)):
    """Update a note/parchment page content"""
    content = payload.get('content', '')
    now = datetime.now(timezone.utc).isoformat()
    result = await db.character_notes.find_one_and_update(
        {'id': note_id, 'sessionId': session_id, 'playerId': player_id},
        {'$set': {'content': content, 'updatedAt': now}},
        return_document=True
    )
    if not result:
        raise HTTPException(status_code=404, detail="Note nicht gefunden")
    result.pop('_id', None)
    return result

@router.delete("/notes/{session_id}/{player_id}/{note_id}", response_model=Dict)
async def delete_note(session_id: str, player_id: str, note_id: str, db: AsyncIOMotorDatabase = Depends(get_database)):
    """Delete a note/parchment page"""
    result = await db.character_notes.delete_one({'id': note_id, 'sessionId': session_id, 'playerId': player_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Note nicht gefunden")
    return {'message': 'Note gelöscht', 'id': note_id}