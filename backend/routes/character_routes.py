from fastapi import APIRouter, UploadFile, File, HTTPException
from fastapi.responses import FileResponse
from pathlib import Path
import shutil
import os
from typing import Dict

UPLOAD_DIR = Path(__file__).resolve().parent.parent / 'uploads' / 'character'
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

router = APIRouter(prefix="/character", tags=["character"]) 

BASE_SHEET_PATH = UPLOAD_DIR / 'base.pdf'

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


def get_player_sheet_path(session_id: str, player_id: str) -> Path:
    return UPLOAD_DIR / f"{session_id}_{player_id}.pdf"


@router.get("/sheets/{session_id}/{player_id}", response_model=Dict[str, str])
async def get_character_sheet_meta(session_id: str, player_id: str):
    """Return metadata including a direct file endpoint to stream the player's PDF."""
    path = get_player_sheet_path(session_id, player_id)
    if not path.exists():
        raise HTTPException(status_code=404, detail="Kein Charakterbogen gefunden")
    return {
        "sessionId": session_id,
        "playerId": player_id,
        "exists": "true",
        "fileEndpoint": f"/api/character/sheets/{session_id}/{player_id}/file"
    }


@router.get("/sheets/{session_id}/{player_id}/file")
async def stream_character_sheet(session_id: str, player_id: str):
    path = get_player_sheet_path(session_id, player_id)
    if not path.exists():
        raise HTTPException(status_code=404, detail="Kein Charakterbogen gefunden")
    return FileResponse(path, media_type='application/pdf', filename=path.name)


@router.post("/sheets/{session_id}/{player_id}", response_model=Dict[str, str])
async def replace_character_sheet(session_id: str, player_id: str, file: UploadFile = File(...)):
    """Replace the player's character sheet with an uploaded PDF (edit/save flow)."""
    if file.content_type != 'application/pdf':
        raise HTTPException(status_code=400, detail="Nur PDF-Dateien sind erlaubt.")
    try:
        path = get_player_sheet_path(session_id, player_id)
        with path.open('wb') as buffer:
            shutil.copyfileobj(file.file, buffer)
        return {"message": "Charakterbogen aktualisiert", "path": str(path)}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Fehler beim Speichern: {str(e)}")