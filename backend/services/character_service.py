from typing import List, Optional
from datetime import datetime, timezone
import os
from motor import motor_asyncio
from ..models.character_sheet import CharacterSheet, CharacterSheetCreate, CharacterSheetUpdate, CustomPage
import logging

logger = logging.getLogger(__name__)

# MongoDB connection
client = motor_asyncio.AsyncIOMotorClient(os.environ.get('MONGO_URL'))
db = client[os.environ.get('DB_NAME', 'lotr_dice')]

class CharacterService:
    @staticmethod
    async def create_character_sheet(session_id: str, player_id: str, player_name: str, data: CharacterSheetCreate) -> CharacterSheet:
        """Create a new character sheet for a player in a session"""
        try:
            # Check if character sheet already exists for this player in this session
            existing = await db.character_sheets.find_one({
                "sessionId": session_id,
                "playerId": player_id
            })
            
            if existing:
                raise ValueError(f"Character sheet already exists for player {player_name} in this session")
            
            character_sheet = CharacterSheet(
                sessionId=session_id,
                playerId=player_id,
                playerName=player_name,
                data=data.data,
                customPages=data.customPages or [],
                createdAt=datetime.now(timezone.utc),
                updatedAt=datetime.now(timezone.utc)
            )
            
            # Convert datetime objects to ISO strings for MongoDB
            sheet_dict = character_sheet.model_dump()
            sheet_dict['createdAt'] = sheet_dict['createdAt'].isoformat()
            sheet_dict['updatedAt'] = sheet_dict['updatedAt'].isoformat()
            
            await db.character_sheets.insert_one(sheet_dict)
            logger.info(f"Created character sheet for player {player_name} in session {session_id}")
            
            return character_sheet
            
        except Exception as e:
            logger.error(f"Error creating character sheet: {str(e)}")
            raise
    
    @staticmethod
    async def get_character_sheet(session_id: str, player_id: str) -> Optional[CharacterSheet]:
        """Get character sheet for a specific player in a session"""
        try:
            result = await db.character_sheets.find_one({
                "sessionId": session_id,
                "playerId": player_id
            })
            
            if not result:
                return None
                
            # Convert ISO strings back to datetime objects
            if isinstance(result.get('createdAt'), str):
                result['createdAt'] = datetime.fromisoformat(result['createdAt'])
            if isinstance(result.get('updatedAt'), str):
                result['updatedAt'] = datetime.fromisoformat(result['updatedAt'])
            
            return CharacterSheet(**result)
            
        except Exception as e:
            logger.error(f"Error getting character sheet: {str(e)}")
            raise
    
    @staticmethod
    async def update_character_sheet(session_id: str, player_id: str, update_data: CharacterSheetUpdate) -> Optional[CharacterSheet]:
        """Update an existing character sheet"""
        try:
            # Build update document
            update_doc = {"updatedAt": datetime.now(timezone.utc).isoformat()}
            
            if update_data.data:
                update_doc["data"] = update_data.data.model_dump()
            
            if update_data.customPages is not None:
                update_doc["customPages"] = update_data.customPages
            
            result = await db.character_sheets.find_one_and_update(
                {"sessionId": session_id, "playerId": player_id},
                {"$set": update_doc},
                return_document=True
            )
            
            if not result:
                return None
            
            # Convert ISO strings back to datetime objects
            if isinstance(result.get('createdAt'), str):
                result['createdAt'] = datetime.fromisoformat(result['createdAt'])
            if isinstance(result.get('updatedAt'), str):
                result['updatedAt'] = datetime.fromisoformat(result['updatedAt'])
            
            logger.info(f"Updated character sheet for player {result['playerName']} in session {session_id}")
            return CharacterSheet(**result)
            
        except Exception as e:
            logger.error(f"Error updating character sheet: {str(e)}")
            raise
    
    @staticmethod
    async def delete_character_sheet(session_id: str, player_id: str) -> bool:
        """Delete a character sheet"""
        try:
            result = await db.character_sheets.delete_one({
                "sessionId": session_id,
                "playerId": player_id
            })
            
            success = result.deleted_count > 0
            if success:
                logger.info(f"Deleted character sheet for player {player_id} in session {session_id}")
            
            return success
            
        except Exception as e:
            logger.error(f"Error deleting character sheet: {str(e)}")
            raise
    
    @staticmethod
    async def add_custom_page(session_id: str, player_id: str, page: CustomPage) -> Optional[CharacterSheet]:
        """Add a custom page to a character sheet"""
        try:
            # Convert page to dict with ISO datetime
            page_dict = page.model_dump()
            page_dict['createdAt'] = page_dict['createdAt'].isoformat()
            page_dict['updatedAt'] = page_dict['updatedAt'].isoformat()
            
            result = await db.character_sheets.find_one_and_update(
                {"sessionId": session_id, "playerId": player_id},
                {
                    "$push": {"customPages": page_dict},
                    "$set": {"updatedAt": datetime.now(timezone.utc).isoformat()}
                },
                return_document=True
            )
            
            if not result:
                return None
            
            # Convert ISO strings back to datetime objects
            if isinstance(result.get('createdAt'), str):
                result['createdAt'] = datetime.fromisoformat(result['createdAt'])
            if isinstance(result.get('updatedAt'), str):
                result['updatedAt'] = datetime.fromisoformat(result['updatedAt'])
            
            logger.info(f"Added custom page to character sheet for player {result['playerName']}")
            return CharacterSheet(**result)
            
        except Exception as e:
            logger.error(f"Error adding custom page: {str(e)}")
            raise
    
    @staticmethod
    async def update_custom_page(session_id: str, player_id: str, page_id: str, title: str, content: str) -> Optional[CharacterSheet]:
        """Update a specific custom page"""
        try:
            result = await db.character_sheets.find_one_and_update(
                {
                    "sessionId": session_id, 
                    "playerId": player_id,
                    "customPages.id": page_id
                },
                {
                    "$set": {
                        "customPages.$.title": title,
                        "customPages.$.content": content,
                        "customPages.$.updatedAt": datetime.now(timezone.utc).isoformat(),
                        "updatedAt": datetime.now(timezone.utc).isoformat()
                    }
                },
                return_document=True
            )
            
            if not result:
                return None
            
            # Convert ISO strings back to datetime objects
            if isinstance(result.get('createdAt'), str):
                result['createdAt'] = datetime.fromisoformat(result['createdAt'])
            if isinstance(result.get('updatedAt'), str):
                result['updatedAt'] = datetime.fromisoformat(result['updatedAt'])
            
            logger.info(f"Updated custom page {page_id} for player {result['playerName']}")
            return CharacterSheet(**result)
            
        except Exception as e:
            logger.error(f"Error updating custom page: {str(e)}")
            raise
    
    @staticmethod
    async def delete_custom_page(session_id: str, player_id: str, page_id: str) -> Optional[CharacterSheet]:
        """Delete a specific custom page"""
        try:
            result = await db.character_sheets.find_one_and_update(
                {"sessionId": session_id, "playerId": player_id},
                {
                    "$pull": {"customPages": {"id": page_id}},
                    "$set": {"updatedAt": datetime.now(timezone.utc).isoformat()}
                },
                return_document=True
            )
            
            if not result:
                return None
            
            # Convert ISO strings back to datetime objects
            if isinstance(result.get('createdAt'), str):
                result['createdAt'] = datetime.fromisoformat(result['createdAt'])
            if isinstance(result.get('updatedAt'), str):
                result['updatedAt'] = datetime.fromisoformat(result['updatedAt'])
            
            logger.info(f"Deleted custom page {page_id} for player {result['playerName']}")
            return CharacterSheet(**result)
            
        except Exception as e:
            logger.error(f"Error deleting custom page: {str(e)}")
            raise