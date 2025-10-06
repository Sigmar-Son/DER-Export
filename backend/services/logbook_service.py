from motor.motor_asyncio import AsyncIOMotorDatabase
from models.logbook import LogbookEntry, LogbookEntryCreate, LogbookEntryUpdate
from typing import List, Optional
from datetime import datetime, timezone
import logging

logger = logging.getLogger(__name__)

class LogbookService:
    
    @staticmethod
    async def create_entry(session_id: str, entry_data: LogbookEntryCreate, db: AsyncIOMotorDatabase) -> LogbookEntry:
        """Erstellt einen neuen Logbuch-Eintrag"""
        try:
            # Client-Timestamp verwenden falls verfügbar, sonst Server-Zeit
            if entry_data.clientTimestamp:
                try:
                    # Client-Zeit direkt verwenden (ohne Zeitzone-Konvertierung)
                    if 'T' in entry_data.clientTimestamp and 'Z' not in entry_data.clientTimestamp:
                        # Lokale Client-Zeit ohne Zeitzone-Suffix
                        client_time = datetime.fromisoformat(entry_data.clientTimestamp)
                    else:
                        # Fallback für ISO-Strings mit Z
                        client_time = datetime.fromisoformat(entry_data.clientTimestamp.replace('Z', '+00:00'))
                    
                    print(f"Using client timestamp: {entry_data.clientTimestamp} -> {client_time}")
                except Exception as e:
                    print(f"Error parsing client timestamp: {e}")
                    # Fallback auf Server-Zeit bei ungültigem Client-Timestamp
                    client_time = datetime.now(timezone.utc)
            else:
                client_time = datetime.now(timezone.utc)
            
            entry = LogbookEntry(
                sessionId=session_id,
                content=entry_data.content,
                authorName=entry_data.authorName,
                authorRole=entry_data.authorRole,
                createdAt=client_time,
                updatedAt=client_time
            )
            
            # In MongoDB speichern
            entry_dict = entry.dict()
            await db.logbook_entries.insert_one(entry_dict)
            
            logger.info(f"Logbook entry created for session {session_id} by {entry_data.authorName}")
            return entry
            
        except Exception as e:
            logger.error(f"Error creating logbook entry: {str(e)}")
            raise Exception(f"Fehler beim Erstellen des Logbuch-Eintrags: {str(e)}")
    
    @staticmethod
    async def get_session_entries(session_id: str, db: AsyncIOMotorDatabase) -> List[LogbookEntry]:
        """Lädt alle Logbuch-Einträge einer Session"""
        try:
            entries_data = await db.logbook_entries.find({"sessionId": session_id}).sort("createdAt", -1).to_list(1000)
            entries = []
            
            for entry_data in entries_data:
                if "_id" in entry_data:
                    del entry_data["_id"]
                entries.append(LogbookEntry(**entry_data))
            
            return entries
            
        except Exception as e:
            logger.error(f"Error loading logbook entries for session {session_id}: {str(e)}")
            return []
    
    @staticmethod
    async def update_entry(entry_id: str, update_data: LogbookEntryUpdate, db: AsyncIOMotorDatabase) -> Optional[LogbookEntry]:
        """Aktualisiert einen Logbuch-Eintrag"""
        try:
            # updatedAt: bevorzugt Client-Zeit verwenden
            updated_at = None
            if update_data.clientTimestamp:
                try:
                    if 'T' in update_data.clientTimestamp and 'Z' not in update_data.clientTimestamp:
                        updated_at = datetime.fromisoformat(update_data.clientTimestamp)
                    else:
                        updated_at = datetime.fromisoformat(update_data.clientTimestamp.replace('Z', '+00:00'))
                except Exception:
                    updated_at = datetime.now(timezone.utc)
            else:
                updated_at = datetime.now(timezone.utc)

            # Update in MongoDB
            update_dict = {"content": update_data.content, "updatedAt": updated_at}
            
            result = await db.logbook_entries.update_one(
                {"id": entry_id},
                {"$set": update_dict}
            )
            
            if result.modified_count == 0:
                return None
            
            # Updated entry laden
            entry_data = await db.logbook_entries.find_one({"id": entry_id})
            if not entry_data:
                return None
            
            if "_id" in entry_data:
                del entry_data["_id"]
            
            logger.info(f"Logbook entry {entry_id} updated")
            return LogbookEntry(**entry_data)
            
        except Exception as e:
            logger.error(f"Error updating logbook entry {entry_id}: {str(e)}")
            raise Exception(f"Fehler beim Aktualisieren des Logbuch-Eintrags: {str(e)}")
    
    @staticmethod
    async def delete_entry(entry_id: str, db: AsyncIOMotorDatabase) -> bool:
        """Löscht einen Logbuch-Eintrag"""
        try:
            result = await db.logbook_entries.delete_one({"id": entry_id})
            
            if result.deleted_count > 0:
                logger.info(f"Logbook entry {entry_id} deleted")
                return True
            else:
                return False
                
        except Exception as e:
            logger.error(f"Error deleting logbook entry {entry_id}: {str(e)}")
            raise Exception(f"Fehler beim Löschen des Logbuch-Eintrags: {str(e)}")
    
    @staticmethod
    async def get_entry(entry_id: str, db: AsyncIOMotorDatabase) -> Optional[LogbookEntry]:
        """Lädt einen spezifischen Logbuch-Eintrag"""
        try:
            entry_data = await db.logbook_entries.find_one({"id": entry_id})
            if not entry_data:
                return None
            
            if "_id" in entry_data:
                del entry_data["_id"]
            
            return LogbookEntry(**entry_data)
            
        except Exception as e:
            logger.error(f"Error loading logbook entry {entry_id}: {str(e)}")
            return None