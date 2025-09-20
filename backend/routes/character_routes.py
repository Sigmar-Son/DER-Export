from fastapi import APIRouter, UploadFile, File, HTTPException, Depends
from fastapi.responses import FileResponse
from pathlib import Path
import shutil
import os
import uuid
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

@router.post("/base", response_model=Dict[str, str])
async def upload_base_character_sheet(file: UploadFile = File(...)):
    if file.content_type != 'application/pdf':
        raise HTTPException(status_code=400, detail="Nur PDF-Dateien sind erlaubt.")
    try:
        with BASE_SHEET_PATH.open('wb') as buffer:
            shutil.copyfileobj(file.file, buffer)
        return {"message": "Basis-Charakterbogen hochgeladen", "path": str(BASE_SHEET_PATH)}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Fehler beim Hochladen: {str(e)}")

@router.post("/base/by-url", response_model=Dict[str, str])
async def set_base_by_url(payload: Dict[str, str]):
    import httpx
    url = payload.get('url')
    if not url:
        raise HTTPException(status_code=400, detail="url fehlt")
    try:
        async with httpx.AsyncClient(timeout=30) as client:
            r = await client.get(url)
            r.raise_for_status()
            BASE_SHEET_PATH.write_bytes(r.content)
        return {"message": "Basis-Charakterbogen gesetzt", "path": str(BASE_SHEET_PATH)}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Fehler beim Setzen der Basis: {str(e)}")


def resolve_profile(db_session: dict, player_id: str):
    for p in db_session.get('profiles', []):
        if p.get('id') == player_id:
            return p
    return None

# ============ PDF streaming kept for backward compatibility (unused in overlay-only mode)
@router.get("/sheets/{session_id}/{player_id}", response_model=Dict[str, str])
async def get_character_sheet_meta(session_id: str, player_id: str, db: AsyncIOMotorDatabase = Depends(get_database)):
    session_data = await db.sessions.find_one({"id": session_id})
    if not session_data:
        raise HTTPException(status_code=404, detail="Session nicht gefunden")
    profile = resolve_profile(session_data, player_id)
    if not profile or not profile.get('characterSheetPath'):
        raise HTTPException(status_code=404, detail="Kein Charakterbogen gefunden")
    return {
        "sessionId": session_id,
        "playerId": player_id,
        "exists": "true",
        "fileEndpoint": f"/api/character/sheets/{session_id}/{player_id}/file"
    }

@router.get("/sheets/{session_id}/{player_id}/file")
async def stream_character_sheet(session_id: str, player_id: str, db: AsyncIOMotorDatabase = Depends(get_database)):
    from fastapi.responses import StreamingResponse
    session_data = await db.sessions.find_one({"id": session_id})
    if not session_data:
        raise HTTPException(status_code=404, detail="Session nicht gefunden")
    profile = resolve_profile(session_data, player_id)
    if not profile or not profile.get('characterSheetPath'):
        raise HTTPException(status_code=404, detail="Kein Charakterbogen gefunden")
    path = Path(profile['characterSheetPath'])
    if not path.exists():
        raise HTTPException(status_code=404, detail="Datei nicht gefunden")
    fileobj = path.open('rb')
    headers = {"Content-Disposition": f'inline; filename="{path.name}"'}
    return StreamingResponse(fileobj, media_type='application/pdf', headers=headers)

@router.post("/sheets/{session_id}/{player_id}", response_model=Dict[str, str])
async def replace_character_sheet(session_id: str, player_id: str, file: UploadFile = File(...), db: AsyncIOMotorDatabase = Depends(get_database)):
    if file.content_type != 'application/pdf':
        raise HTTPException(status_code=400, detail="Nur PDF-Dateien sind erlaubt.")
    session_data = await db.sessions.find_one({"id": session_id})
    if not session_data:
        raise HTTPException(status_code=404, detail="Session nicht gefunden")
    profile = resolve_profile(session_data, player_id)
    if not profile:
        raise HTTPException(status_code=404, detail="Profil nicht gefunden")
    profile_path = profile.get('characterSheetPath')
    if profile_path:
        target_path = Path(profile_path)
    else:
        from services.character_service import sanitize_filename
        safe = sanitize_filename(profile.get('ingameName', 'Charakter'))
        session_dir = UPLOAD_DIR / session_id
        session_dir.mkdir(parents=True, exist_ok=True)
        target_path = session_dir / f"{safe}_Charakterbogen.pdf"
    try:
        with target_path.open('wb') as buffer:
            shutil.copyfileobj(file.file, buffer)
        for p in session_data['profiles']:
            if p['id'] == player_id:
                p['characterSheetPath'] = str(target_path)
                break
        await db.sessions.update_one({"id": session_id}, {"$set": session_data})
        return {"message": "Charakterbogen aktualisiert", "path": str(target_path)}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Fehler beim Speichern: {str(e)}")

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
    import uuid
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