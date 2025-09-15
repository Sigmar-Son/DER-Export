from motor.motor_asyncio import AsyncIOMotorDatabase
from models.session import Session, SessionCreate, UserProfile, UserProfileCreate
from typing import List, Optional
import logging
from services.character_service import try_create_player_sheet_copy

logger = logging.getLogger(__name__)

class SessionService:
    
    @staticmethod
    async def create_session(session_data: SessionCreate, db: AsyncIOMotorDatabase) -> Session:
        """Erstellt eine neue Session mit DM-Profil"""
        try:
            # Neue Session erstellen
            session = Session(
                partyName=session_data.partyName,
                dmName=session_data.dmName,
                password=session_data.password
            )
            
            # DM-Profil erstellen und zur Session hinzufügen
            dm_profile = UserProfile(
                role="dm",
                ingameName=session_data.dmName,
                realName=None  # DM braucht keinen real name
            )
            session.profiles.append(dm_profile)
            
            # In MongoDB speichern
            session_dict = session.dict()
            _ = await db.sessions.insert_one(session_dict)
            
            logger.info(f"Session created: {session.id} ({session.partyName}) with DM: {session.dmName}")
            return session
            
        except Exception as e:
            logger.error(f"Error creating session: {str(e)}")
            raise Exception(f"Fehler beim Erstellen der Session: {str(e)}")
    
    @staticmethod
    async def get_session(session_id: str, db: AsyncIOMotorDatabase) -> Optional[Session]:
        """Lädt eine Session anhand der ID"""
        try:
            session_data = await db.sessions.find_one({"id": session_id})
            if not session_data:
                return None
            
            # MongoDB _id entfernen
            if "_id" in session_data:
                del session_data["_id"]
            
            return Session(**session_data)
            
        except Exception as e:
            logger.error(f"Error loading session {session_id}: {str(e)}")
            return None
    
    @staticmethod
    async def get_all_sessions(db: AsyncIOMotorDatabase) -> List[Session]:
        """Lädt alle Sessions"""
        try:
            sessions_data = await db.sessions.find().to_list(1000)
            sessions = []
            
            for session_data in sessions_data:
                if "_id" in session_data:
                    del session_data["_id"]
                sessions.append(Session(**session_data))
            
            return sessions
            
        except Exception as e:
            logger.error(f"Error loading all sessions: {str(e)}")
            return []
    
    @staticmethod
    async def add_profile_to_session(session_id: str, profile_data: UserProfileCreate, db: AsyncIOMotorDatabase) -> Optional[Session]:
        """Fügt ein neues Profil zu einer Session hinzu"""
        try:
            # Session laden
            session = await SessionService.get_session(session_id, db)
            if not session:
                raise Exception("Session nicht gefunden")
            
            # Neues Profil erstellen
            new_profile = UserProfile(
                role=profile_data.role,
                ingameName=profile_data.ingameName,
                realName=profile_data.realName,
                culture=profile_data.culture,
                gender=profile_data.gender
            )
            
            # Nur für Spieler: Charakterbogen-Kopie anlegen
            if new_profile.role == 'player':
                sheet_path = try_create_player_sheet_copy(session, new_profile.ingameName)
                if sheet_path:
                    new_profile.characterSheetPath = sheet_path
            
            # Profil zur Session hinzufügen
            session.profiles.append(new_profile)
            
            # Session in MongoDB aktualisieren
            session_dict = session.dict()
            await db.sessions.update_one(
                {"id": session_id},
                {"$set": session_dict}
            )
            
            logger.info(f"Profile added to session {session_id}: {new_profile.ingameName} ({new_profile.role})")
            return session
            
        except Exception as e:
            logger.error(f"Error adding profile to session {session_id}: {str(e)}")
            raise Exception(f"Fehler beim Hinzufügen des Profils: {str(e)}")
    
    @staticmethod
    async def delete_session(session_id: str, password: str, db: AsyncIOMotorDatabase) -> bool:
        """Löscht eine Session mit Passwort-Verifizierung"""
        try:
            # Session laden für Passwort-Check
            session = await SessionService.get_session(session_id, db)
            if not session:
                raise Exception("Session nicht gefunden")
            
            # Passwort prüfen
            if session.password != password:
                raise Exception("Falsches Passwort")
            
            # Session löschen
            result = await db.sessions.delete_one({"id": session_id})
            
            if result.deleted_count > 0:
                logger.info(f"Session deleted: {session_id} ({session.partyName})")
                return True
            else:
                return False
                
        except Exception as e:
            logger.error(f"Error deleting session {session_id}: {str(e)}")
            raise Exception(f"Fehler beim Löschen der Session: {str(e)}")
    
    @staticmethod
    async def verify_session_password(session_id: str, password: str, db: AsyncIOMotorDatabase) -> bool:
        """Verifiziert das Session-Passwort"""
        try:
            session = await SessionService.get_session(session_id, db)
            if not session:
                return False
            
            return session.password == password
            
        except Exception as e:
            logger.error(f"Error verifying password for session {session_id}: {str(e)}")
            return False