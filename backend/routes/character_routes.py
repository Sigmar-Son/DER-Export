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

@router.get("/diagnose/acroform")
async def diagnose_acroform(url: str):
    """Download PDF from URL and return AcroForm field info."""
    import httpx
    from pypdf import PdfReader
    try:
        async with httpx.AsyncClient(timeout=30) as client:
            r = await client.get(url)
            r.raise_for_status()
            tmp_path = UPLOAD_DIR / "__diagnose.pdf"
            tmp_path.write_bytes(r.content)
        reader = PdfReader(str(tmp_path))
        fields = reader.get_fields() or {}
        names = list(fields.keys()) if fields else []
        return {
            "hasAcroForm": bool(fields),
            "fieldCount": len(names),
            "fieldNames": names[:100]
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Diagnose fehlgeschlagen: {str(e)}")