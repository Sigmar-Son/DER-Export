from fastapi import APIRouter, HTTPException, Depends
from pathlib import Path
from typing import List
from motor.motor_asyncio import AsyncIOMotorDatabase
from models.story import Story, StoryPage, StoryPageCreate, StoryPageUpdate, StoryResponse
from datetime import datetime, timezone
import uuid

router = APIRouter(prefix="/story", tags=["story"])

async def get_database():
    """Get database connection"""
    from server import db
    return db

@router.get("/{session_id}", response_model=StoryResponse)
async def get_story(session_id: str, db: AsyncIOMotorDatabase = Depends(get_database)):
    """Get story for a session (DM only)"""
    
    story = await db.stories.find_one({'session_id': session_id})
    
    if not story:
        # Create empty story if none exists
        story_data = {
            'id': str(uuid.uuid4()),
            'session_id': session_id,
            'dm_name': '',  # Will be updated when first page is created
            'pages': [],
            'created_at': datetime.now(timezone.utc),
            'updated_at': datetime.now(timezone.utc)
        }
        
        await db.stories.insert_one(story_data)
        story = story_data
    
    # Remove MongoDB _id field
    story.pop('_id', None)
    
    return StoryResponse(**story)

@router.post("/{session_id}/pages", response_model=StoryPage)
async def create_story_page(
    session_id: str, 
    page_data: StoryPageCreate,
    dm_name: str,
    db: AsyncIOMotorDatabase = Depends(get_database)
):
    """Create a new story page"""
    
    # Find or create story
    story = await db.stories.find_one({'session_id': session_id})
    
    if not story:
        # Create new story
        story_data = {
            'id': str(uuid.uuid4()),
            'session_id': session_id,
            'dm_name': dm_name,
            'pages': [],
            'created_at': datetime.now(timezone.utc),
            'updated_at': datetime.now(timezone.utc)
        }
        await db.stories.insert_one(story_data)
        story = story_data
    
    # Create new page
    page_id = str(uuid.uuid4())
    current_time = datetime.now(timezone.utc)
    
    # Determine page number (highest + 1)
    page_number = len(story.get('pages', [])) + 1
    
    new_page = {
        'id': page_id,
        'title': page_data.title,
        'content': page_data.content,
        'page_number': page_number,
        'created_at': current_time,
        'updated_at': current_time
    }
    
    # Add page to story
    await db.stories.update_one(
        {'session_id': session_id},
        {
            '$push': {'pages': new_page},
            '$set': {
                'dm_name': dm_name,
                'updated_at': current_time
            }
        }
    )
    
    return StoryPage(**new_page)

@router.put("/{session_id}/pages/{page_id}", response_model=StoryPage)
async def update_story_page(
    session_id: str,
    page_id: str,
    page_update: StoryPageUpdate,
    db: AsyncIOMotorDatabase = Depends(get_database)
):
    """Update a story page"""
    
    story = await db.stories.find_one({'session_id': session_id})
    if not story:
        raise HTTPException(status_code=404, detail="Story nicht gefunden")
    
    # Find page in story
    page_found = False
    updated_pages = []
    
    for page in story.get('pages', []):
        if page['id'] == page_id:
            page_found = True
            # Update page data
            if page_update.title is not None:
                page['title'] = page_update.title
            if page_update.content is not None:
                page['content'] = page_update.content
            page['updated_at'] = datetime.now(timezone.utc)
        updated_pages.append(page)
    
    if not page_found:
        raise HTTPException(status_code=404, detail="Seite nicht gefunden")
    
    # Update story in database
    await db.stories.update_one(
        {'session_id': session_id},
        {
            '$set': {
                'pages': updated_pages,
                'updated_at': datetime.now(timezone.utc)
            }
        }
    )
    
    # Return updated page
    updated_page = next(page for page in updated_pages if page['id'] == page_id)
    return StoryPage(**updated_page)

@router.delete("/{session_id}/pages/{page_id}")
async def delete_story_page(
    session_id: str,
    page_id: str,
    db: AsyncIOMotorDatabase = Depends(get_database)
):
    """Delete a story page"""
    
    story = await db.stories.find_one({'session_id': session_id})
    if not story:
        raise HTTPException(status_code=404, detail="Story nicht gefunden")
    
    # Filter out the page to delete
    original_pages = story.get('pages', [])
    updated_pages = [page for page in original_pages if page['id'] != page_id]
    
    if len(updated_pages) == len(original_pages):
        raise HTTPException(status_code=404, detail="Seite nicht gefunden")
    
    # Renumber remaining pages
    for i, page in enumerate(updated_pages):
        page['page_number'] = i + 1
    
    # Update story in database
    await db.stories.update_one(
        {'session_id': session_id},
        {
            '$set': {
                'pages': updated_pages,
                'updated_at': datetime.now(timezone.utc)
            }
        }
    )
    
    return {"message": "Seite gelöscht", "page_id": page_id}

@router.post("/{session_id}/pages/{page_id}/reorder")
async def reorder_story_page(
    session_id: str,
    page_id: str,
    new_position: int,
    db: AsyncIOMotorDatabase = Depends(get_database)
):
    """Reorder a story page to a new position"""
    
    story = await db.stories.find_one({'session_id': session_id})
    if not story:
        raise HTTPException(status_code=404, detail="Story nicht gefunden")
    
    pages = story.get('pages', [])
    
    # Find the page to move
    page_to_move = None
    page_index = -1
    
    for i, page in enumerate(pages):
        if page['id'] == page_id:
            page_to_move = page
            page_index = i
            break
    
    if page_to_move is None:
        raise HTTPException(status_code=404, detail="Seite nicht gefunden")
    
    # Validate new position
    if new_position < 1 or new_position > len(pages):
        raise HTTPException(status_code=400, detail="Ungültige Position")
    
    # Remove page from current position
    pages.pop(page_index)
    
    # Insert at new position (convert to 0-based index)
    pages.insert(new_position - 1, page_to_move)
    
    # Renumber all pages
    for i, page in enumerate(pages):
        page['page_number'] = i + 1
        page['updated_at'] = datetime.now(timezone.utc)
    
    # Update story in database
    await db.stories.update_one(
        {'session_id': session_id},
        {
            '$set': {
                'pages': pages,
                'updated_at': datetime.now(timezone.utc)
            }
        }
    )
    
    return {"message": "Seite neu angeordnet", "page_id": page_id, "new_position": new_position}