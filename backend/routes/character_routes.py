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
# Notes (Parchment pages)
# =========================

@router.get("/notes/{session_id}/{player_id}", response_model=List[Dict])
async def get_notes(session_id: str, player_id: str, db: AsyncIOMotorDatabase = Depends(get_database)):
    """Return all parchment note pages for the player profile."""
    session_data = await db.sessions.find_one({"id": session_id})
    if not session_data:
        raise HTTPException(status_code=404, detail="Session nicht gefunden")
    profile = resolve_profile(session_data, player_id)
    if not profile or profile.get('role') != 'player':
        raise HTTPException(status_code=404, detail="Profil nicht gefunden oder keine Spielerrolle")

    notes = await db.character_notes.find({"sessionId": session_id, "playerId": player_id}).sort("createdAt", 1).to_list(length=None)
    for n in notes:
        n.pop('_id', None)
    return notes

@router.post("/notes/{session_id}/{player_id}", response_model=Dict)
async def create_note(session_id: str, player_id: str, db: AsyncIOMotorDatabase = Depends(get_database)):
    """Create a new blank parchment page for the player."""
    session_data = await db.sessions.find_one({"id": session_id})
    if not session_data:
        raise HTTPException(status_code=404, detail="Session nicht gefunden")
    profile = resolve_profile(session_data, player_id)
    if not profile or profile.get('role') != 'player':
        raise HTTPException(status_code=404, detail="Profil nicht gefunden oder keine Spielerrolle")

    from uuid import uuid4
    now = datetime.now(timezone.utc).isoformat()
    note = {
        "id": str(uuid4()),
        "sessionId": session_id,
        "playerId": player_id,
        "content": "",
        "createdAt": now,
        "updatedAt": now,
    }
    await db.character_notes.insert_one(note)
    note.pop('_id', None)
    return note

@router.put("/notes/{session_id}/{player_id}/{note_id}", response_model=Dict)
async def update_note(session_id: str, player_id: str, note_id: str, payload: Dict, db: AsyncIOMotorDatabase = Depends(get_database)):
    """Update the content of a parchment page (autosave)."""
    session_data = await db.sessions.find_one({"id": session_id})
    if not session_data:
        raise HTTPException(status_code=404, detail="Session nicht gefunden")
    profile = resolve_profile(session_data, player_id)
    if not profile or profile.get('role') != 'player':
        raise HTTPException(status_code=404, detail="Profil nicht gefunden oder keine Spielerrolle")

    content = payload.get('content', '')
    now = datetime.now(timezone.utc).isoformat()
    result = await db.character_notes.find_one_and_update(
        {"id": note_id, "sessionId": session_id, "playerId": player_id},
        {"$set": {"content": content, "updatedAt": now}},
        return_document=True
    )
    if not result:
        raise HTTPException(status_code=404, detail="Notiz nicht gefunden")
    result.pop('_id', None)
    return result

@router.delete("/notes/{session_id}/{player_id}/{note_id}", response_model=Dict)
async def delete_note(session_id: str, player_id: str, note_id: str, db: AsyncIOMotorDatabase = Depends(get_database)):
    """Delete a parchment page belonging to the player."""
    session_data = await db.sessions.find_one({"id": session_id})
    if not session_data:
        raise HTTPException(status_code=404, detail="Session nicht gefunden")
    profile = resolve_profile(session_data, player_id)
    if not profile or profile.get('role') != 'player':
        raise HTTPException(status_code=404, detail="Profil nicht gefunden oder keine Spielerrolle")

    result = await db.character_notes.delete_one({"id": note_id, "sessionId": session_id, "playerId": player_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Notiz nicht gefunden")
    return {"deleted": True, "id": note_id}

# =========================
# Notes settings (custom parchment background)
# =========================

@router.get("/notes-settings/{session_id}/{player_id}", response_model=Dict)
async def get_notes_settings(session_id: str, player_id: str, db: AsyncIOMotorDatabase = Depends(get_database)):
    doc = await db.character_notes_settings.find_one({"sessionId": session_id, "playerId": player_id})
    if doc:
        doc.pop('_id', None)
        return doc
    return {"sessionId": session_id, "playerId": player_id, "parchmentBackgroundUrl": ""}

@router.put("/notes-settings/{session_id}/{player_id}", response_model=Dict)
async def update_notes_settings(session_id: str, player_id: str, payload: Dict, db: AsyncIOMotorDatabase = Depends(get_database)):
    url = payload.get('parchmentBackgroundUrl', '')
    now = datetime.now(timezone.utc).isoformat()
    doc = {
        "sessionId": session_id,
        "playerId": player_id,
        "parchmentBackgroundUrl": url,
        "updatedAt": now,
    }
    await db.character_notes_settings.update_one(
        {"sessionId": session_id, "playerId": player_id},
        {"$set": doc},
        upsert=True
    )
    return doc