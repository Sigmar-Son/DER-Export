from fastapi import APIRouter, HTTPException, Depends
from typing import List
from motor.motor_asyncio import AsyncIOMotorDatabase
from models.dice_roll import DiceRollRequest, DiceRollResult
from services.dice_service import DiceService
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

router = APIRouter(prefix="/dice", tags=["dice"])

@router.post("/roll", response_model=DiceRollResult)
async def roll_dice(request: DiceRollRequest, db: AsyncIOMotorDatabase = Depends(get_database)):
    """Führt einen Würfelwurf durch und speichert das Ergebnis"""
    try:
        # Würfeln
        result = DiceService.roll_dice(request)
        
        # In MongoDB speichern
        result_dict = result.dict()
        await db.dice_rolls.insert_one(result_dict)
        
        # Alte Einträge bereinigen (nur die letzten 50 behalten)
        total_count = await db.dice_rolls.count_documents({})
        if total_count > 50:
            # Älteste Einträge löschen
            oldest_docs = await db.dice_rolls.find().sort("timestamp", 1).limit(total_count - 50).to_list(total_count - 50)
            oldest_ids = [doc["_id"] for doc in oldest_docs]
            await db.dice_rolls.delete_many({"_id": {"$in": oldest_ids}})
        
        return result
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Fehler beim Würfeln: {str(e)}")

@router.get("/history", response_model=List[DiceRollResult])
async def get_dice_history(db: AsyncIOMotorDatabase = Depends(get_database)):
    """Holt die letzten 3 Würfelwürfe"""
    try:
        # Die letzten 3 Würfe holen (nach Timestamp sortiert)
        rolls = await db.dice_rolls.find().sort("timestamp", -1).limit(3).to_list(3)
        
        # MongoDB _id entfernen und in DiceRollResult konvertieren
        results = []
        for roll in rolls:
            if "_id" in roll:
                del roll["_id"]
            results.append(DiceRollResult(**roll))
        
        return results
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Fehler beim Laden der Historie: {str(e)}")