from fastapi import APIRouter, UploadFile, File, HTTPException, Depends
from fastapi.responses import FileResponse
from pathlib import Path
import shutil
import os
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
    """Upload the base character sheet PDF which is used to create per-player copies."""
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
    """Download PDF from URL and set as base.pdf."""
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

@router.get("/sheets/{session_id}/{player_id}", response_model=Dict[str, str])
async def get_character_sheet_meta(session_id: str, player_id: str, db: AsyncIOMotorDatabase = Depends(get_database)):
    """Return metadata including a direct file endpoint to stream the player's PDF."""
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
    headers = {
        "Content-Disposition": f'inline; filename="{path.name}"'
    }
    return StreamingResponse(fileobj, media_type='application/pdf', headers=headers)

@router.post("/sheets/{session_id}/{player_id}", response_model=Dict[str, str])
async def replace_character_sheet(session_id: str, player_id: str, file: UploadFile = File(...), db: AsyncIOMotorDatabase = Depends(get_database)):
    """Replace the player's character sheet with an uploaded PDF (edit/save flow)."""
    if file.content_type != 'application/pdf':
        raise HTTPException(status_code=400, detail="Nur PDF-Dateien sind erlaubt.")
    session_data = await db.sessions.find_one({"id": session_id})
    if not session_data:
        raise HTTPException(status_code=404, detail="Session nicht gefunden")
    profile = resolve_profile(session_data, player_id)
    if not profile:
        raise HTTPException(status_code=404, detail="Profil nicht gefunden")

    # Ensure dir exists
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
        # Update profile path in DB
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
    """Import mapping from a fillable PDF (AcroForm)."""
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
                    # Determine field name
                    name = None
                    if annot.get('/T'):
                        name = str(annot.get('/T'))
                    else:
                        parent = annot.get('/Parent')
                        if parent and parent.get('/T'):
                            name = str(parent.get('/T'))
                    if not name:
                        continue
                    # Field type
                    ftype = 'text'
                    parent = annot.get('/Parent') or annot
                    ft = parent.get('/FT')
                    if str(ft) == '/Btn':
                        ff = parent.get('/Ff') or 0
                        # Radio flag bit 15 (1<<15)
                        ftype = 'radio' if (int(ff) & (1 << 15)) else 'checkbox'
                    elif str(ft) == '/Tx':
                        ftype = 'text'
                    else:
                        ftype = 'text'
                    mapping.append({
                        'name': name,
                        'type': ftype,
                        'pageIndex': page_index,
                        'rect': [float(rect[0]), float(rect[1]), float(rect[2]), float(rect[3])]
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