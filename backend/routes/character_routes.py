from fastapi import APIRouter, HTTPException, status
from typing import List
from models.character_sheet import (
    CharacterSheet, 
    CharacterSheetCreate, 
    CharacterSheetUpdate, 
    CharacterSheetResponse,
    CustomPage
)
from services.character_service import CharacterService
from services.sse_service import SSEService
import logging

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/character", tags=["character"])

@router.post("/sheets/{session_id}/{player_id}", response_model=CharacterSheetResponse)
async def create_character_sheet(
    session_id: str,
    player_id: str,
    player_name: str,
    data: CharacterSheetCreate
):
    """Create a new character sheet for a player"""
    try:
        character_sheet = await CharacterService.create_character_sheet(
            session_id, player_id, player_name, data
        )
        
        # Broadcast SSE event for character sheet creation
        sse_service = SSEService()
        await sse_service.broadcast_to_session(session_id, {
            "type": "character_sheet_created",
            "data": {
                "playerId": player_id,
                "playerName": player_name,
                "action": "created"
            }
        })
        
        return CharacterSheetResponse.from_character_sheet(character_sheet)
        
    except ValueError as e:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=str(e)
        )
    except Exception as e:
        logger.error(f"Error creating character sheet: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to create character sheet"
        )

@router.get("/sheets/{session_id}/{player_id}", response_model=CharacterSheetResponse)
async def get_character_sheet(session_id: str, player_id: str):
    """Get character sheet for a specific player"""
    try:
        character_sheet = await CharacterService.get_character_sheet(session_id, player_id)
        
        if not character_sheet:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Character sheet not found"
            )
        
        return CharacterSheetResponse.from_character_sheet(character_sheet)
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error getting character sheet: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to get character sheet"
        )

@router.put("/sheets/{session_id}/{player_id}", response_model=CharacterSheetResponse)
async def update_character_sheet(
    session_id: str,
    player_id: str,
    update_data: CharacterSheetUpdate
):
    """Update an existing character sheet"""
    try:
        character_sheet = await CharacterService.update_character_sheet(
            session_id, player_id, update_data
        )
        
        if not character_sheet:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Character sheet not found"
            )
        
        # Broadcast SSE event for character sheet update
        sse_service = SSEService()
        await sse_service.broadcast_to_session(session_id, {
            "type": "character_sheet_updated",
            "data": {
                "playerId": player_id,
                "playerName": character_sheet.playerName,
                "action": "updated"
            }
        })
        
        return CharacterSheetResponse.from_character_sheet(character_sheet)
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error updating character sheet: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to update character sheet"
        )

@router.delete("/sheets/{session_id}/{player_id}")
async def delete_character_sheet(session_id: str, player_id: str):
    """Delete a character sheet"""
    try:
        success = await CharacterService.delete_character_sheet(session_id, player_id)
        
        if not success:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Character sheet not found"
            )
        
        # Broadcast SSE event for character sheet deletion
        sse_service = SSEService()
        await sse_service.broadcast_to_session(session_id, {
            "type": "character_sheet_deleted",
            "data": {
                "playerId": player_id,
                "action": "deleted"
            }
        })
        
        return {"message": "Character sheet deleted successfully"}
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error deleting character sheet: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to delete character sheet"
        )

@router.post("/sheets/{session_id}/{player_id}/pages", response_model=CharacterSheetResponse)
async def add_custom_page(
    session_id: str,
    player_id: str,
    title: str,
    content: str = ""
):
    """Add a custom page to a character sheet"""
    try:
        page = CustomPage(
            title=title,
            content=content
        )
        
        character_sheet = await CharacterService.add_custom_page(
            session_id, player_id, page
        )
        
        if not character_sheet:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Character sheet not found"
            )
        
        # Broadcast SSE event for page addition
        sse_service = SSEService()
        await sse_service.broadcast_to_session(session_id, {
            "type": "character_page_added",
            "data": {
                "playerId": player_id,
                "playerName": character_sheet.playerName,
                "pageTitle": title,
                "action": "page_added"
            }
        })
        
        return CharacterSheetResponse.from_character_sheet(character_sheet)
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error adding custom page: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to add custom page"
        )

@router.put("/sheets/{session_id}/{player_id}/pages/{page_id}", response_model=CharacterSheetResponse)
async def update_custom_page(
    session_id: str,
    player_id: str,
    page_id: str,
    title: str,
    content: str
):
    """Update a specific custom page"""
    try:
        character_sheet = await CharacterService.update_custom_page(
            session_id, player_id, page_id, title, content
        )
        
        if not character_sheet:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Character sheet or page not found"
            )
        
        # Broadcast SSE event for page update
        sse_service = SSEService()
        await sse_service.broadcast_to_session(session_id, {
            "type": "character_page_updated",
            "data": {
                "playerId": player_id,
                "playerName": character_sheet.playerName,
                "pageId": page_id,
                "pageTitle": title,
                "action": "page_updated"
            }
        })
        
        return CharacterSheetResponse.from_character_sheet(character_sheet)
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error updating custom page: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to update custom page"
        )

@router.delete("/sheets/{session_id}/{player_id}/pages/{page_id}", response_model=CharacterSheetResponse)
async def delete_custom_page(session_id: str, player_id: str, page_id: str):
    """Delete a specific custom page"""
    try:
        character_sheet = await CharacterService.delete_custom_page(
            session_id, player_id, page_id
        )
        
        if not character_sheet:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Character sheet or page not found"
            )
        
        # Broadcast SSE event for page deletion
        sse_service = SSEService()
        await sse_service.broadcast_to_session(session_id, {
            "type": "character_page_deleted",
            "data": {
                "playerId": player_id,
                "playerName": character_sheet.playerName,
                "pageId": page_id,
                "action": "page_deleted"
            }
        })
        
        return CharacterSheetResponse.from_character_sheet(character_sheet)
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error deleting custom page: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to delete custom page"
        )