from fastapi import APIRouter, HTTPException, Depends
from typing import List
from motor.motor_asyncio import AsyncIOMotorDatabase
from models.session import SessionCreate, SessionResponse, SessionDetail, UserProfileCreate, UserProfile
from services.session_service import SessionService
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

router = APIRouter(prefix="/sessions", tags=["sessions"])

@router.post("/", response_model=SessionDetail)
async def create_session(session_data: SessionCreate, db: AsyncIOMotorDatabase = Depends(get_database)):
    """Erstellt eine neue Session mit DM-Profil"""
    try:
        session = await SessionService.create_session(session_data, db)
        return SessionDetail.from_session(session)
        
    except Exception as e:
        logger.error(f"Error creating session: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/", response_model=List[SessionResponse])
async def get_all_sessions(db: AsyncIOMotorDatabase = Depends(get_database)):
    """Lädt alle Sessions (für DM Session Manager)"""
    try:
        sessions = await SessionService.get_all_sessions(db)
        return [SessionResponse.from_session(session) for session in sessions]
        
    except Exception as e:
        logger.error(f"Error loading sessions: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Fehler beim Laden der Sessions: {str(e)}")

@router.get("/{session_id}", response_model=SessionDetail)
async def get_session(session_id: str, db: AsyncIOMotorDatabase = Depends(get_database)):
    """Lädt eine spezifische Session mit allen Profilen"""
    try:
        session = await SessionService.get_session(session_id, db)
        if not session:
            raise HTTPException(status_code=404, detail="Session nicht gefunden")
        
        return SessionDetail.from_session(session)
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error loading session {session_id}: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Fehler beim Laden der Session: {str(e)}")

@router.post("/{session_id}/profiles", response_model=UserProfile)
async def add_profile_to_session(session_id: str, profile_data: UserProfileCreate, db: AsyncIOMotorDatabase = Depends(get_database)):
    """Fügt ein neues Profil zu einer Session hinzu"""
    try:
        session = await SessionService.add_profile_to_session(session_id, profile_data, db)
        if not session:
            raise HTTPException(status_code=404, detail="Session nicht gefunden")
        
        # Finde das neu hinzugefügte Profil
        for profile in session.profiles:
            if profile.ingameName == profile_data.ingameName and profile.role == profile_data.role:
                return profile
        
        raise HTTPException(status_code=500, detail="Profil konnte nicht gefunden werden")
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error adding profile to session {session_id}: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/{session_id}/profiles", response_model=List[UserProfile])
async def get_session_profiles(session_id: str, db: AsyncIOMotorDatabase = Depends(get_database)):
    """Lädt alle Profile einer Session"""
    try:
        session = await SessionService.get_session(session_id, db)
        if not session:
            raise HTTPException(status_code=404, detail="Session nicht gefunden")
        
        return session.profiles
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error loading profiles for session {session_id}: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Fehler beim Laden der Profile: {str(e)}")

@router.post("/{session_id}/verify-password")
async def verify_session_password(session_id: str, password_data: dict, db: AsyncIOMotorDatabase = Depends(get_database)):
    """Verifiziert das Session-Passwort"""
    try:
        password = password_data.get("password", "")
        is_valid = await SessionService.verify_session_password(session_id, password, db)
        
        return {"valid": is_valid}
        
    except Exception as e:
        logger.error(f"Error verifying password for session {session_id}: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Fehler bei der Passwort-Verifizierung: {str(e)}")

@router.delete("/{session_id}")
async def delete_session(session_id: str, password_data: dict, db: AsyncIOMotorDatabase = Depends(get_database)):
    """Löscht eine Session mit Passwort-Verifizierung"""
    try:
        password = password_data.get("password", "")
        success = await SessionService.delete_session(session_id, password, db)
        
        if success:
            return {"message": "Session erfolgreich gelöscht"}
        else:
            raise HTTPException(status_code=500, detail="Session konnte nicht gelöscht werden")
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error deleting session {session_id}: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))