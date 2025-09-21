from fastapi import APIRouter, UploadFile, File, HTTPException, Depends
from fastapi.responses import FileResponse
from pathlib import Path
import shutil
from typing import List
from motor.motor_asyncio import AsyncIOMotorDatabase
from models.wiki_rule import WikiRule, WikiRuleCreate, WikiRuleList
from datetime import datetime
import uuid

router = APIRouter(prefix="/api/wiki", tags=["wiki"])

# Upload directory for rule images
WIKI_UPLOAD_DIR = Path("/app/backend/uploads/wiki")
WIKI_UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

async def get_database():
    # Use the existing database connection from server.py
    import sys
    import os
    sys.path.append(os.path.dirname(os.path.dirname(__file__)))
    
    # Import the db from server module
    try:
        from server import db
        return db
    except:
        # Fallback to direct connection
        from motor.motor_asyncio import AsyncIOMotorClient
        MONGO_URL = os.environ.get('MONGO_URL', 'mongodb://localhost:27017')
        client = AsyncIOMotorClient(MONGO_URL)
        return client.fellowship_dice

@router.post("/rules", response_model=WikiRule)
async def upload_rule(
    title: str,
    file: UploadFile = File(...),
    db: AsyncIOMotorDatabase = Depends(get_database)
):
    """Upload a new rule image with title"""
    
    # Validate file type
    if not file.content_type.startswith('image/'):
        raise HTTPException(status_code=400, detail="Nur Bilddateien sind erlaubt")
    
    # Generate unique filename
    rule_id = str(uuid.uuid4())
    file_extension = Path(file.filename).suffix
    image_filename = f"{rule_id}{file_extension}"
    image_path = WIKI_UPLOAD_DIR / image_filename
    
    try:
        # Save uploaded file
        with image_path.open('wb') as buffer:
            shutil.copyfileobj(file.file, buffer)
        
        # Get current max order for alphabetical insertion
        existing_rules = await db.wiki_rules.find({}).sort("title", 1).to_list(length=None)
        
        # Find insertion point for alphabetical order
        order_index = 0
        for i, rule in enumerate(existing_rules):
            if title.lower() < rule['title'].lower():
                order_index = i
                break
            order_index = i + 1
        
        # Update order indices of rules that need to shift
        await db.wiki_rules.update_many(
            {"order_index": {"$gte": order_index}},
            {"$inc": {"order_index": 1}}
        )
        
        # Create rule document
        rule_data = {
            'id': rule_id,
            'title': title,
            'image_path': str(image_path),
            'order_index': order_index,
            'created_at': datetime.utcnow()
        }
        
        await db.wiki_rules.insert_one(rule_data)
        
        rule_data.pop('_id', None)
        return WikiRule(**rule_data)
        
    except Exception as e:
        # Clean up file if database operation failed
        if image_path.exists():
            image_path.unlink()
        raise HTTPException(status_code=500, detail=f"Fehler beim Speichern: {str(e)}")

@router.get("/rules", response_model=WikiRuleList)
async def get_rules(db: AsyncIOMotorDatabase = Depends(get_database)):
    """Get all rules sorted alphabetically"""
    
    rules = await db.wiki_rules.find({}).sort("order_index", 1).to_list(length=None)
    
    # Remove MongoDB _id field
    for rule in rules:
        rule.pop('_id', None)
    
    return WikiRuleList(
        rules=[WikiRule(**rule) for rule in rules],
        total=len(rules)
    )

@router.get("/rules/{rule_id}/image")
async def get_rule_image(rule_id: str, db: AsyncIOMotorDatabase = Depends(get_database)):
    """Get rule image by ID"""
    
    rule = await db.wiki_rules.find_one({'id': rule_id})
    if not rule:
        raise HTTPException(status_code=404, detail="Regel nicht gefunden")
    
    image_path = Path(rule['image_path'])
    if not image_path.exists():
        raise HTTPException(status_code=404, detail="Bild nicht gefunden")
    
    return FileResponse(
        image_path,
        media_type="image/" + image_path.suffix[1:],
        headers={"Content-Disposition": f"inline; filename={rule['title']}.{image_path.suffix[1:]}"}
    )

@router.delete("/rules/{rule_id}")
async def delete_rule(rule_id: str, db: AsyncIOMotorDatabase = Depends(get_database)):
    """Delete a rule and its image"""
    
    rule = await db.wiki_rules.find_one({'id': rule_id})
    if not rule:
        raise HTTPException(status_code=404, detail="Regel nicht gefunden")
    
    # Delete image file
    image_path = Path(rule['image_path'])
    if image_path.exists():
        image_path.unlink()
    
    # Update order indices of following rules
    await db.wiki_rules.update_many(
        {"order_index": {"$gt": rule['order_index']}},
        {"$inc": {"order_index": -1}}
    )
    
    # Delete from database
    await db.wiki_rules.delete_one({'id': rule_id})
    
    return {"message": "Regel gelöscht", "id": rule_id}