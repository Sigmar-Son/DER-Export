from fastapi import APIRouter, HTTPException, Depends
from typing import List, Dict, Any
from motor.motor_asyncio import AsyncIOMotorDatabase
from models.dice_roll import DiceRollRequest, DiceRollResult, DiceRollConfig
from services.dice_service import DiceService
from services.sse_service import sse_service
import os
import random
import uuid
from datetime import datetime, timezone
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

@router.post("/roll-free/{session_id}")
async def roll_free_dice(session_id: str, payload: Dict[str, Any], db: AsyncIOMotorDatabase = Depends(get_database)):
    """Freies Würfeln — beliebige Anzahl W6 und W12, wird in Historie gespeichert."""
    num_d6 = int(payload.get("numD6", 0))
    num_d12 = int(payload.get("numD12", 0))
    rolled_by = payload.get("rolledBy", "Unbekannt")
    
    if num_d6 == 0 and num_d12 == 0:
        raise HTTPException(status_code=400, detail="Mindestens ein Würfel erforderlich")
    
    d6_rolls = [random.randint(1, 6) for _ in range(num_d6)]
    d12_rolls = [random.randint(1, 12) for _ in range(num_d12)]
    total = sum(d6_rolls) + sum(d12_rolls)
    
    result = DiceRollResult(
        id=str(uuid.uuid4()),
        w12Rolls=d12_rolls,
        w12Final=sum(d12_rolls),
        d6Rolls=d6_rolls,
        d6Final=d6_rolls,
        qualityLevel=0,
        total=total,
        isCritical=False,
        isSecretRoll=False,
        rolledBy=rolled_by,
        timestamp=datetime.now(timezone.utc),
        config=DiceRollConfig(numD6=num_d6, isPreferred=False, isDisadvantaged=False, isDesperate=False, isExhausted=False),
    )
    
    result_dict = result.dict()
    result_dict["session_id"] = session_id
    result_dict["isFreeRoll"] = True
    result_dict["freeD12Count"] = num_d12
    await db.dice_rolls.insert_one(result_dict)
    
    # SSE broadcast
    sse_data = result.dict()
    sse_data["timestamp"] = sse_data["timestamp"].isoformat()
    sse_data["isFreeRoll"] = True
    sse_data["freeD12Count"] = num_d12
    await sse_service.broadcast_to_session(session_id, {"type": "dice_roll", "data": sse_data})
    
    resp = result.dict()
    resp["isFreeRoll"] = True
    resp["freeD12Count"] = num_d12
    resp["timestamp"] = resp["timestamp"].isoformat()
    return resp

@router.post("/roll/{session_id}", response_model=DiceRollResult)
async def roll_dice(session_id: str, request: DiceRollRequest, db: AsyncIOMotorDatabase = Depends(get_database)):
    """Führt einen Würfelwurf durch, speichert das Ergebnis und sendet SSE-Update"""
    try:
        # Würfeln
        result = DiceService.roll_dice(request)
        
        # In MongoDB speichern
        result_dict = result.dict()
        result_dict["session_id"] = session_id
        await db.dice_rolls.insert_one(result_dict)
        
        # Alte Einträge bereinigen (nur die letzten 50 pro Session behalten)
        session_count = await db.dice_rolls.count_documents({"session_id": session_id})
        if session_count > 50:
            # Älteste Einträge für diese Session löschen
            oldest_docs = await db.dice_rolls.find({"session_id": session_id}).sort("timestamp", 1).limit(session_count - 50).to_list(session_count - 50)
            oldest_ids = [doc["_id"] for doc in oldest_docs]
            await db.dice_rolls.delete_many({"_id": {"$in": oldest_ids}})
        
        # SSE Event an alle Verbindungen in der Session senden
        result_dict_for_sse = result.dict()
        # Convert datetime to string for JSON serialization
        if 'timestamp' in result_dict_for_sse:
            result_dict_for_sse['timestamp'] = result_dict_for_sse['timestamp'].isoformat()
        
        # Für verdeckte Würfe: Spielern eine verschleierte Version senden
        if result.isSecretRoll:
            # Original für DM
            dm_data = result_dict_for_sse.copy()
            
            # Verschleierte Version für Spieler
            player_data = result_dict_for_sse.copy()
            player_data.update({
                "total": "Alea iacta est - Das Schicksal ist entschieden",
                "w12Rolls": [],
                "w12Final": 0,
                "d6Rolls": [],
                "d6Final": [],
                "qualityLevel": "Alea iacta est - Das Schicksal ist entschieden",
                "isCritical": False,
                "isSecretForPlayers": True
            })
            
            # Beide Versionen senden - SSE-Service muss erweitert werden um role-basierte Filterung
            await sse_service.broadcast_to_session(session_id, {
                "type": "dice_roll",
                "data": result_dict_for_sse,  # Vollständige Daten erstmal für alle
                "dmData": dm_data,
                "playerData": player_data
            })
        else:
            await sse_service.broadcast_to_session(session_id, {
                "type": "dice_roll",
                "data": result_dict_for_sse
            })
        
        logger.info(f"Dice roll broadcast to session {session_id}: {result.total} by {result.rolledBy}")
        
        return result
        
    except Exception as e:
        logger.error(f"Error in dice roll for session {session_id}: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Fehler beim Würfeln: {str(e)}")

@router.get("/latest/{session_id}", response_model=DiceRollResult)
async def get_latest_dice_result(session_id: str, db: AsyncIOMotorDatabase = Depends(get_database)):
    """Holt das neueste Würfelergebnis für eine Session"""
    try:
        # Das neueste Würfelergebnis für diese Session holen
        latest_roll = await db.dice_rolls.find({"session_id": session_id}).sort("timestamp", -1).limit(1).to_list(1)
        
        if not latest_roll:
            raise HTTPException(status_code=404, detail="Keine Würfelergebnisse für diese Session gefunden")
        
        # MongoDB _id entfernen und in DiceRollResult konvertieren
        roll = latest_roll[0]
        if "_id" in roll:
            del roll["_id"]
        if "session_id" in roll:
            del roll["session_id"]  # Remove session_id from response
            
        return DiceRollResult(**roll)
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error loading latest result for session {session_id}: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Fehler beim Laden des neuesten Ergebnisses: {str(e)}")

@router.get("/history/{session_id}", response_model=List[DiceRollResult])
async def get_dice_history(session_id: str, db: AsyncIOMotorDatabase = Depends(get_database)):
    """Holt die letzten 3 Würfelwürfe für eine Session"""
    try:
        # Die letzten 3 Würfe für diese Session holen (nach Timestamp sortiert)
        rolls = await db.dice_rolls.find({"session_id": session_id}).sort("timestamp", -1).limit(3).to_list(3)
        
        # MongoDB _id entfernen und in DiceRollResult konvertieren
        results = []
        for roll in rolls:
            if "_id" in roll:
                del roll["_id"]
            if "session_id" in roll:
                del roll["session_id"]  # Remove session_id from response
            results.append(DiceRollResult(**roll))
        
        return results
        
    except Exception as e:
        logger.error(f"Error loading history for session {session_id}: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Fehler beim Laden der Historie: {str(e)}")

@router.get("/status")
async def status():
    return {"status": "dice service running"}

# WIKI ENDPOINTS - integrated here to avoid routing issues
@router.get("/wiki-rules")
async def get_wiki_rules(db: AsyncIOMotorDatabase = Depends(get_database)):
    """Get all wiki rules"""
    rules = await db.wiki_rules.find({}).sort("order_index", 1).to_list(length=None)
    
    # Remove MongoDB _id field
    for rule in rules:
        rule.pop('_id', None)
    
    return {
        "rules": rules,
        "total": len(rules)
    }

@router.get("/wiki-rules/{rule_id}/image")  
async def get_wiki_rule_image(rule_id: str, db: AsyncIOMotorDatabase = Depends(get_database)):
    """Get rule image by ID"""
    from pathlib import Path
    from fastapi.responses import FileResponse
    from fastapi import HTTPException
    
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