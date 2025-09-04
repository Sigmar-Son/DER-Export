from fastapi import APIRouter, HTTPException, Depends
from typing import List
from motor.motor_asyncio import AsyncIOMotorDatabase
from models.logbook import LogbookEntryCreate, LogbookEntryUpdate, LogbookResponse
from services.logbook_service import LogbookService
from services.sse_service import sse_service
import os
from motor.motor_asyncio import AsyncIOMotorClient
import logging

logger = logging.getLogger(__name__)

# Database dependency
async def get_database() -> AsyncIOMotorDatabase:
    mongo_url = os.environ['MONGO_URL']
    client = AsyncIOMotorClient(mongo_url)
    db = client[os.environ['DB_NAME']]
    return db

router = APIRouter(prefix="/logbook", tags=["logbook"])

@router.post("/{session_id}/entries", response_model=LogbookResponse)
async def create_logbook_entry(session_id: str, entry_data: LogbookEntryCreate, db: AsyncIOMotorDatabase = Depends(get_database)):
    """Erstellt einen neuen Logbuch-Eintrag"""
    try:
        entry = await LogbookService.create_entry(session_id, entry_data, db)
        
        # SSE Event an alle User in der Session senden
        await sse_service.broadcast_to_session(session_id, {
            "type": "logbook_update",
            "action": "create",
            "data": LogbookResponse.from_entry(entry).dict()
        })
        
        return LogbookResponse.from_entry(entry)
        
    except Exception as e:
        logger.error(f"Error creating logbook entry for session {session_id}: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/{session_id}/entries", response_model=List[LogbookResponse])
async def get_session_logbook_entries(session_id: str, db: AsyncIOMotorDatabase = Depends(get_database)):
    """Lädt alle Logbuch-Einträge einer Session"""
    try:
        entries = await LogbookService.get_session_entries(session_id, db)
        return [LogbookResponse.from_entry(entry) for entry in entries]
        
    except Exception as e:
        logger.error(f"Error loading logbook entries for session {session_id}: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Fehler beim Laden der Logbuch-Einträge: {str(e)}")

@router.put("/entries/{entry_id}", response_model=LogbookResponse)
async def update_logbook_entry(entry_id: str, update_data: LogbookEntryUpdate, db: AsyncIOMotorDatabase = Depends(get_database)):
    """Aktualisiert einen Logbuch-Eintrag"""
    try:
        # First get the entry to know which session to broadcast to
        original_entry = await LogbookService.get_entry(entry_id, db)
        if not original_entry:
            raise HTTPException(status_code=404, detail="Logbuch-Eintrag nicht gefunden")
        
        updated_entry = await LogbookService.update_entry(entry_id, update_data, db)
        if not updated_entry:
            raise HTTPException(status_code=404, detail="Logbuch-Eintrag nicht gefunden")
        
        # SSE Event an alle User in der Session senden
        await sse_service.broadcast_to_session(original_entry.sessionId, {
            "type": "logbook_update",
            "action": "update",
            "data": LogbookResponse.from_entry(updated_entry).dict()
        })
        
        return LogbookResponse.from_entry(updated_entry)
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error updating logbook entry {entry_id}: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

@router.delete("/entries/{entry_id}")
async def delete_logbook_entry(entry_id: str, db: AsyncIOMotorDatabase = Depends(get_database)):
    """Löscht einen Logbuch-Eintrag"""
    try:
        # First get the entry to know which session to broadcast to
        entry = await LogbookService.get_entry(entry_id, db)
        if not entry:
            raise HTTPException(status_code=404, detail="Logbuch-Eintrag nicht gefunden")
        
        success = await LogbookService.delete_entry(entry_id, db)
        if not success:
            raise HTTPException(status_code=404, detail="Logbuch-Eintrag nicht gefunden")
        
        # SSE Event an alle User in der Session senden
        await sse_service.broadcast_to_session(entry.sessionId, {
            "type": "logbook_update",
            "action": "delete",
            "data": {"id": entry_id}
        })
        
        return {"message": "Logbuch-Eintrag erfolgreich gelöscht"}
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error deleting logbook entry {entry_id}: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))