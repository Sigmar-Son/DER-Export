from fastapi import APIRouter, HTTPException, Depends, Response, Request, UploadFile, File
from fastapi.responses import Response as FastAPIResponse
from typing import List, Dict, Any, Optional
from motor.motor_asyncio import AsyncIOMotorDatabase
from models.session import SessionCreate, SessionResponse, SessionDetail, UserProfileCreate, UserProfile
from services.session_service import SessionService
from services.sse_service import sse_service
import os
from motor.motor_asyncio import AsyncIOMotorClient
import logging
from datetime import datetime, timezone
import uuid
import re
import secrets
import asyncio
from routes.wiki_routes import WIKI_IMAGES_DIR
from services.storage_service import put_object, get_object, APP_NAME as STORAGE_APP
import json
import base64
from pathlib import Path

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
    try:
        session = await SessionService.create_session(session_data, db)
        return SessionDetail.from_session(session)
    except Exception as e:
        logger.error(f"Error creating session: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/", response_model=List[SessionResponse])
async def get_all_sessions(db: AsyncIOMotorDatabase = Depends(get_database)):
    try:
        sessions = await SessionService.get_all_sessions(db)
        return [SessionResponse.from_session(session) for session in sessions]
    except Exception as e:
        logger.error(f"Error loading sessions: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Fehler beim Laden der Sessions: {str(e)}")

@router.get("/{session_id}", response_model=SessionDetail)
async def get_session(session_id: str, db: AsyncIOMotorDatabase = Depends(get_database)):
    try:
        session = await SessionService.get_session(session_id, db)
        if not session:
            raise HTTPException(status_code=404, detail="Session nicht gefunden")
        # Get onlineUsers from MongoDB directly (not in Session model)
        session_doc = await db.sessions.find_one({"id": session_id}, {"_id": 0, "onlineUsers": 1})
        online_users = session_doc.get("onlineUsers", []) if session_doc else []
        return SessionDetail.from_session(session, online_users)
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error loading session {session_id}: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Fehler beim Laden der Session: {str(e)}")

@router.post("/{session_id}/profiles", response_model=UserProfile)
async def add_profile_to_session(session_id: str, profile_data: UserProfileCreate, db: AsyncIOMotorDatabase = Depends(get_database)):
    try:
        session = await SessionService.add_profile_to_session(session_id, profile_data, db)
        if not session:
            raise HTTPException(status_code=404, detail="Session nicht gefunden")
        for profile in session.profiles:
            if profile.ingameName == profile_data.ingameName and profile.role == profile_data.role:
                return profile
        raise HTTPException(status_code=500, detail="Profil konnte nicht gefunden werden")
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error adding profile to session {session_id}: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

@router.put("/{session_id}/profiles/{profile_id}")
async def update_profile(session_id: str, profile_id: str, profile_data: dict, db: AsyncIOMotorDatabase = Depends(get_database)):
    """Update an existing profile in the session"""
    try:
        # Find the session
        session_doc = await db.sessions.find_one({"id": session_id})
        if not session_doc:
            raise HTTPException(status_code=404, detail="Session nicht gefunden")
        
        # Find and update the profile
        profiles = session_doc.get("profiles", [])
        profile_found = False
        
        for i, profile in enumerate(profiles):
            if profile.get("id") == profile_id:
                # Update allowed fields
                if "ingameName" in profile_data:
                    profiles[i]["ingameName"] = profile_data["ingameName"]
                if "realName" in profile_data:
                    profiles[i]["realName"] = profile_data["realName"]
                if "gender" in profile_data:
                    profiles[i]["gender"] = profile_data["gender"]
                if "culture" in profile_data:
                    profiles[i]["culture"] = profile_data["culture"]
                profile_found = True
                break
        
        if not profile_found:
            raise HTTPException(status_code=404, detail="Profil nicht gefunden")
        
        # Save the updated profiles
        await db.sessions.update_one(
            {"id": session_id},
            {"$set": {"profiles": profiles}}
        )
        
        # Broadcast the update
        await sse_service.broadcast_to_session(session_id, {
            "type": "profile_updated",
            "data": {"profileId": profile_id, "profiles": profiles}
        })
        
        # Return the updated profile
        for profile in profiles:
            if profile.get("id") == profile_id:
                return profile
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error updating profile {profile_id} in session {session_id}: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/{session_id}/profiles", response_model=List[UserProfile])
async def get_session_profiles(session_id: str, db: AsyncIOMotorDatabase = Depends(get_database)):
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
    try:
        password = password_data.get("password", "")
        is_valid = await SessionService.verify_session_password(session_id, password, db)
        return {"valid": is_valid}
    except Exception as e:
        logger.error(f"Error verifying password for session {session_id}: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Fehler bei der Passwort-Verifizierung: {str(e)}")


# =============================
# Shared Inventory (Geteiltes Inventar)
# =============================

@router.get("/{session_id}/inventory")
async def get_inventory(session_id: str, db: AsyncIOMotorDatabase = Depends(get_database)):
    """Get the shared inventory for a session"""
    doc = await db.sessions.find_one({"id": session_id}, {"_id": 0, "sharedInventory": 1, "inventoryLockedFor": 1, "id": 1})
    if not doc:
        raise HTTPException(status_code=404, detail="Session nicht gefunden")
    return {
        "content": doc.get("sharedInventory", ""),
        "lockedFor": doc.get("inventoryLockedFor", [])
    }

@router.put("/{session_id}/inventory")
async def update_inventory(session_id: str, payload: Dict[str, Any], db: AsyncIOMotorDatabase = Depends(get_database)):
    """Update the shared inventory — all session members can write"""
    content = payload.get("content", "")
    result = await db.sessions.update_one(
        {"id": session_id},
        {"$set": {"sharedInventory": content}}
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Session nicht gefunden")
    
    await sse_service.broadcast_to_session(session_id, {
        "type": "inventory_updated",
        "data": {"content": content}
    })
    return {"ok": True}

@router.put("/{session_id}/inventory/lock")
async def lock_inventory(session_id: str, payload: Dict[str, Any], db: AsyncIOMotorDatabase = Depends(get_database)):
    """DM locks inventory for specific profiles or all players"""
    profile_ids = payload.get("profileIds", [])
    
    if not profile_ids:
        raise HTTPException(status_code=400, detail="profileIds required")
    
    await db.sessions.update_one(
        {"id": session_id},
        {"$addToSet": {"inventoryLockedFor": {"$each": profile_ids}}}
    )
    
    doc = await db.sessions.find_one({"id": session_id}, {"_id": 0, "inventoryLockedFor": 1})
    locked = doc.get("inventoryLockedFor", [])
    
    await sse_service.broadcast_to_session(session_id, {
        "type": "inventory_lock_changed",
        "data": {"lockedFor": locked}
    })
    return {"ok": True, "lockedFor": locked}

@router.put("/{session_id}/inventory/unlock")
async def unlock_inventory(session_id: str, payload: Dict[str, Any], db: AsyncIOMotorDatabase = Depends(get_database)):
    """DM unlocks inventory for specific profiles or all players"""
    profile_ids = payload.get("profileIds", [])
    unlock_all = payload.get("unlockAll", False)
    
    if unlock_all:
        await db.sessions.update_one({"id": session_id}, {"$set": {"inventoryLockedFor": []}})
    elif profile_ids:
        await db.sessions.update_one({"id": session_id}, {"$pull": {"inventoryLockedFor": {"$in": profile_ids}}})
    
    doc = await db.sessions.find_one({"id": session_id}, {"_id": 0, "inventoryLockedFor": 1})
    locked = doc.get("inventoryLockedFor", [])
    
    await sse_service.broadcast_to_session(session_id, {
        "type": "inventory_lock_changed",
        "data": {"lockedFor": locked}
    })
    return {"ok": True, "lockedFor": locked}

TRAIT_CATEGORIES = ["merkmale", "vorteile", "belohnungen", "wunden", "makel"]

@router.get("/{session_id}/traits/{profile_id}")
async def get_traits(session_id: str, profile_id: str, db: AsyncIOMotorDatabase = Depends(get_database)):
    doc = await db.character_traits.find_one({"sessionId": session_id, "profileId": profile_id}, {"_id": 0})
    traits = (doc or {}).get("traits", {})
    return {"traits": {c: traits.get(c, []) for c in TRAIT_CATEGORIES}, "heroName": (doc or {}).get("heroName", "")}

@router.put("/{session_id}/traits/{profile_id}/name")
async def update_hero_name(session_id: str, profile_id: str, payload: Dict[str, Any], db: AsyncIOMotorDatabase = Depends(get_database)):
    name = str(payload.get("heroName") or "").strip()[:80]
    if not await db.sessions.find_one({"id": session_id}, {"_id": 1}):
        raise HTTPException(status_code=404, detail="Session nicht gefunden")
    await db.character_traits.update_one(
        {"sessionId": session_id, "profileId": profile_id},
        {"$set": {"heroName": name, "updatedAt": datetime.now(timezone.utc).isoformat()}},
        upsert=True,
    )
    await sse_service.broadcast_to_session(session_id, {
        "type": "hero_name_updated",
        "data": {"profileId": profile_id, "heroName": name}
    })
    return {"ok": True, "heroName": name}

@router.put("/{session_id}/traits/{profile_id}")
async def update_traits(session_id: str, profile_id: str, payload: Dict[str, Any], db: AsyncIOMotorDatabase = Depends(get_database)):
    raw = payload.get("traits")
    if not isinstance(raw, dict) or any(not isinstance(raw.get(c, []), list) for c in TRAIT_CATEGORIES):
        raise HTTPException(status_code=422, detail="traits must map categories to lists")
    if not await db.sessions.find_one({"id": session_id}, {"_id": 1}):
        raise HTTPException(status_code=404, detail="Session nicht gefunden")
    traits = {c: [str(e).strip()[:120] for e in raw.get(c, []) if str(e).strip()] for c in TRAIT_CATEGORIES}
    await db.character_traits.update_one(
        {"sessionId": session_id, "profileId": profile_id},
        {"$set": {"traits": traits, "updatedAt": datetime.now(timezone.utc).isoformat()}},
        upsert=True,
    )
    await sse_service.broadcast_to_session(session_id, {
        "type": "traits_updated",
        "data": {"profileId": profile_id, "traits": traits}
    })
    return {"ok": True, "traits": traits}


# =============================
# Bibliothek: Wikipedia (DM)
# =============================
def _wiki_fields(payload: Dict[str, Any]) -> Dict[str, str]:
    name = str(payload.get("name") or "").strip()[:150]
    if not name:
        raise HTTPException(status_code=422, detail="Name erforderlich")
    return {"name": name, "content": str(payload.get("content") or "")[:50000],
            "publicContent": str(payload.get("publicContent") or "")[:50000],
            "ability": str(payload.get("ability") or "")[:5000],
            "culture": str(payload.get("culture") or "allgemein")[:60]}

WIKI_KINDS = ("wiki", "patron", "hero")

def _kind_query(kind: str) -> Dict[str, Any]:
    return {"kind": kind} if kind in ("patron", "hero") else {"kind": {"$in": [None, "wiki"]}}

async def _broadcast_patron_if_active(db, session_id: str, entry_id: str):
    doc = await db.sessions.find_one({"id": session_id}, {"_id": 0, "activePatronId": 1})
    if doc and doc.get("activePatronId") == entry_id:
        await sse_service.broadcast_to_session(session_id, {"type": "patron_updated"})

@router.get("/{session_id}/library/wiki")
async def list_library_wiki(session_id: str, kind: str = "wiki", category: Optional[str] = None, db: AsyncIOMotorDatabase = Depends(get_database)):
    query = {"sessionId": session_id, **_kind_query(kind)}
    if category:
        query["category"] = category
    entries = await db.library_wiki.find(query, {"_id": 0}).to_list(5000)
    entries.sort(key=lambda e: e["name"].lower())
    return {"entries": entries}

@router.post("/{session_id}/library/wiki")
async def create_library_wiki(session_id: str, payload: Dict[str, Any], db: AsyncIOMotorDatabase = Depends(get_database)):
    fields = _wiki_fields(payload)
    if not await db.sessions.find_one({"id": session_id}, {"_id": 1}):
        raise HTTPException(status_code=404, detail="Session nicht gefunden")
    now = datetime.now(timezone.utc).isoformat()
    kind = payload.get("kind") if payload.get("kind") in WIKI_KINDS else "wiki"
    extra = {}
    if kind == "hero":
        if payload.get("category") not in TRAIT_CATEGORIES:
            raise HTTPException(status_code=422, detail="Ungültige Kategorie")
        extra["category"] = payload["category"]
    entry = {"id": str(uuid.uuid4()), "sessionId": session_id, "kind": kind, **extra, **fields, "createdAt": now, "updatedAt": now}
    await db.library_wiki.insert_one(dict(entry))
    return entry

@router.put("/{session_id}/library/wiki/{entry_id}")
async def update_library_wiki(session_id: str, entry_id: str, payload: Dict[str, Any], db: AsyncIOMotorDatabase = Depends(get_database)):
    fields = {k: v for k, v in _wiki_fields(payload).items() if k == "name" or k in payload}
    fields["updatedAt"] = datetime.now(timezone.utc).isoformat()
    existing = await db.library_wiki.find_one({"sessionId": session_id, "id": entry_id}, {"_id": 0, "name": 1, "kind": 1, "category": 1})
    if not existing:
        raise HTTPException(status_code=404, detail="Eintrag nicht gefunden")
    await db.library_wiki.update_one({"sessionId": session_id, "id": entry_id}, {"$set": fields})
    if existing["name"].lower() != fields["name"].lower():
        await _rename_wiki_links(db, session_id, existing["name"], fields["name"])
    if existing.get("kind") == "hero" and existing["name"] != fields["name"]:
        await _rename_hero_traits(db, session_id, existing["category"], existing["name"], fields["name"])
    await _broadcast_patron_if_active(db, session_id, entry_id)
    return await db.library_wiki.find_one({"id": entry_id}, {"_id": 0})

async def _rename_hero_traits(db, session_id: str, category: str, old: str, new: str):
    field = f"traits.{category}"
    async for doc in db.character_traits.find({"sessionId": session_id, field: old}, {"_id": 0}):
        traits = doc["traits"]
        traits[category] = [new if t == old else t for t in traits[category]]
        await db.character_traits.update_one({"sessionId": session_id, "profileId": doc["profileId"]}, {"$set": {"traits": traits}})
        await sse_service.broadcast_to_session(session_id, {"type": "traits_updated", "data": {"profileId": doc["profileId"], "traits": traits}})

async def _rename_wiki_links(db, session_id: str, old: str, new: str):
    pattern = re.compile(r"(_\[[^\[\]/]+/\[)\s*" + re.escape(old.strip()) + r"\s*(\])", re.IGNORECASE)
    repl = lambda m: m.group(1) + new + m.group(2)
    async for doc in db.library_wiki.find({"sessionId": session_id}, {"_id": 0, "id": 1, "content": 1, "publicContent": 1}):
        changes = {f: pattern.sub(repl, doc.get(f) or "") for f in ("content", "publicContent")}
        if any(changes[f] != (doc.get(f) or "") for f in changes):
            await db.library_wiki.update_one({"id": doc["id"]}, {"$set": changes})

@router.delete("/{session_id}/library/wiki/{entry_id}")
async def delete_library_wiki(session_id: str, entry_id: str, db: AsyncIOMotorDatabase = Depends(get_database)):
    res = await db.library_wiki.delete_one({"sessionId": session_id, "id": entry_id})
    if res.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Eintrag nicht gefunden")
    await _broadcast_patron_if_active(db, session_id, entry_id)
    return {"ok": True}

# =============================
# Bibliothek: Besondere Gegenstände
# =============================
ITEM_WIKI_SUFFIX = " (Besonderer Gegenstand)"

def _item_fields(payload: Dict[str, Any]) -> Dict[str, Any]:
    name = str(payload.get("name") or "").strip()[:120]
    if not name:
        raise HTTPException(status_code=422, detail="Name erforderlich")
    props = payload.get("eigenschaften") or []
    if not isinstance(props, list):
        raise HTTPException(status_code=422, detail="eigenschaften muss eine Liste sein")
    return {
        "name": name,
        "fundort": str(payload.get("fundort") or "").strip()[:200],
        "bezugsperson": str(payload.get("bezugsperson") or "").strip()[:200],
        "eigenschaften": [str(p).strip()[:200] for p in props if str(p).strip()][:50],
        "traeger": str(payload.get("traeger") or "").strip()[:200],
    }

async def _ensure_unique_item(db, session_id: str, name: str):
    pattern = {"$regex": f"^{re.escape(name)}$", "$options": "i"}
    if await db.library_items.find_one({"sessionId": session_id, "name": pattern}, {"_id": 1}) or \
            await db.library_wiki.find_one({"sessionId": session_id, "name": {"$regex": f"^{re.escape(name + ITEM_WIKI_SUFFIX)}$", "$options": "i"}}, {"_id": 1}):
        raise HTTPException(status_code=409, detail=f"„{name}“ existiert bereits")

@router.get("/{session_id}/library/items")
async def list_library_items(session_id: str, db: AsyncIOMotorDatabase = Depends(get_database)):
    items = await db.library_items.find({"sessionId": session_id}, {"_id": 0}).to_list(2000)
    items.sort(key=lambda i: i["name"].lower())
    return {"items": items}

@router.post("/{session_id}/library/items")
async def create_library_item(session_id: str, payload: Dict[str, Any], db: AsyncIOMotorDatabase = Depends(get_database)):
    fields = _item_fields(payload)
    if not await db.sessions.find_one({"id": session_id}, {"_id": 1}):
        raise HTTPException(status_code=404, detail="Session nicht gefunden")
    await _ensure_unique_item(db, session_id, fields["name"])
    now = datetime.now(timezone.utc).isoformat()
    wiki = {"id": str(uuid.uuid4()), "sessionId": session_id, "kind": "wiki", "name": fields["name"] + ITEM_WIKI_SUFFIX,
            "content": "", "publicContent": "", "ability": "", "culture": "allgemein", "createdAt": now, "updatedAt": now}
    await db.library_wiki.insert_one(dict(wiki))
    item = {"id": str(uuid.uuid4()), "sessionId": session_id, **fields, "wikiEntryId": wiki["id"], "createdAt": now}
    await db.library_items.insert_one(dict(item))
    return item

@router.put("/{session_id}/library/items/{item_id}")
async def update_library_item(session_id: str, item_id: str, payload: Dict[str, Any], db: AsyncIOMotorDatabase = Depends(get_database)):
    fields = _item_fields(payload)
    existing = await db.library_items.find_one({"sessionId": session_id, "id": item_id}, {"_id": 0})
    if not existing:
        raise HTTPException(status_code=404, detail="Gegenstand nicht gefunden")
    if existing["name"].lower() != fields["name"].lower():
        await _ensure_unique_item(db, session_id, fields["name"])
    await db.library_items.update_one({"id": item_id}, {"$set": fields})
    if existing["name"] != fields["name"] and existing.get("wikiEntryId"):
        wiki = await db.library_wiki.find_one({"id": existing["wikiEntryId"]}, {"_id": 0, "name": 1})
        if wiki:
            new_name = fields["name"] + ITEM_WIKI_SUFFIX
            await db.library_wiki.update_one({"id": existing["wikiEntryId"]}, {"$set": {"name": new_name}})
            await _rename_wiki_links(db, session_id, wiki["name"], new_name)
    return await db.library_items.find_one({"id": item_id}, {"_id": 0})

@router.delete("/{session_id}/library/items/{item_id}")
async def delete_library_item(session_id: str, item_id: str, db: AsyncIOMotorDatabase = Depends(get_database)):
    res = await db.library_items.delete_one({"sessionId": session_id, "id": item_id})
    if res.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Gegenstand nicht gefunden")
    return {"ok": True}

# =============================
# Bibliothek: Dateien (Object Storage)
# =============================
ALLOWED_IMAGE_TYPES = {"image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif"}
MAX_UPLOAD_BYTES = 15 * 1024 * 1024

async def _store_library_file(db, session_id: str, file: UploadFile, source: str) -> Dict[str, Any]:
    ext = ALLOWED_IMAGE_TYPES.get(file.content_type or "")
    if not ext:
        raise HTTPException(status_code=400, detail="Nur Bilddateien (JPG, PNG, WEBP, GIF) erlaubt")
    data = await file.read()
    if len(data) > MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=413, detail="Datei zu groß (max. 15 MB)")
    if not await db.sessions.find_one({"id": session_id}, {"_id": 1}):
        raise HTTPException(status_code=404, detail="Session nicht gefunden")
    file_id = str(uuid.uuid4())
    result = await asyncio.to_thread(put_object, f"{STORAGE_APP}/sessions/{session_id}/{file_id}.{ext}", data, file.content_type)
    seq = await _next_file_seq(db, session_id, source)
    record = {
        "id": file_id, "sessionId": session_id, "storagePath": result["path"],
        "seq": seq, "displayName": f"{FILE_SOURCE_LABELS.get(source, 'Datei')} {seq}",
        "originalFilename": file.filename or f"{file_id}.{ext}", "contentType": file.content_type,
        "size": result.get("size", len(data)), "source": source, "isDeleted": False,
        "createdAt": datetime.now(timezone.utc).isoformat(),
    }
    await db.library_files.insert_one(dict(record))
    record.pop("storagePath")
    record["url"] = f"/api/sessions/{session_id}/library/files/{file_id}/content"
    return record

FILE_SOURCE_LABELS = {"patron": "Gönner-Porträt", "upload": "Bibliothek-Upload", "rules": "Regelwiki-Bild"}
GLOBAL_COUNTER = "__global__"

async def _next_file_seq(db, scope: str, source: str) -> int:
    doc = await db.file_counters.find_one_and_update(
        {"scope": scope, "source": source}, {"$inc": {"seq": 1}}, upsert=True, return_document=True)
    return doc["seq"]

async def _backfill_file_names(db, session_id: str):
    async for rec in db.library_files.find({"sessionId": session_id, "seq": {"$exists": False}}, {"_id": 0, "id": 1, "source": 1}).sort("createdAt", 1):
        seq = await _next_file_seq(db, session_id, rec["source"])
        await db.library_files.update_one({"id": rec["id"]}, {"$set": {"seq": seq, "displayName": f"{FILE_SOURCE_LABELS.get(rec['source'], 'Datei')} {seq}"}})

async def _rule_files(db) -> List[Dict[str, Any]]:
    pipeline = [
        {"$sort": {"created_at": 1}},
        {"$project": {"_id": 0, "id": 1, "title": 1, "created_at": 1, "pages": {"$map": {"input": {"$ifNull": ["$pages", []]}, "as": "p", "in": {
            "id": "$$p.id", "file_path": "$$p.file_path", "order": "$$p.order", "displayName": "$$p.displayName", "fileSeq": "$$p.fileSeq",
            "content_type": "$$p.content_type", "b64len": {"$strLenBytes": {"$ifNull": ["$$p.image_data", ""]}}}}}}},
    ]
    files = []
    async for doc in db.wiki_documents.aggregate(pipeline):
        for page in sorted(doc["pages"], key=lambda p: p.get("order") or 0):
            if not page.get("fileSeq"):
                page["fileSeq"] = await _next_file_seq(db, GLOBAL_COUNTER, "rules")
                page["displayName"] = f"{FILE_SOURCE_LABELS['rules']} {page['fileSeq']}"
                await db.wiki_documents.update_one({"id": doc["id"], "pages.id": page["id"]},
                                                   {"$set": {"pages.$.fileSeq": page["fileSeq"], "pages.$.displayName": page["displayName"]}})
            files.append({
                "id": page["id"], "displayName": page["displayName"], "source": "rules", "seq": page["fileSeq"],
                "contentType": page.get("content_type") or "image/jpeg", "size": page["b64len"] * 3 // 4,
                "url": f"/api/wiki/images/{page['file_path']}", "context": doc.get("title", ""),
                "createdAt": doc["created_at"].isoformat() if hasattr(doc.get("created_at"), "isoformat") else doc.get("created_at"),
            })
    return files

@router.get("/{session_id}/library/files")
async def list_library_files(session_id: str, db: AsyncIOMotorDatabase = Depends(get_database)):
    await _backfill_file_names(db, session_id)
    files = await db.library_files.find({"sessionId": session_id, "isDeleted": False}, {"_id": 0, "storagePath": 0}).to_list(2000)
    for f in files:
        f["url"] = f"/api/sessions/{session_id}/library/files/{f['id']}/content"
    files += await _rule_files(db)
    files.sort(key=lambda f: (list(FILE_SOURCE_LABELS).index(f["source"]) if f["source"] in FILE_SOURCE_LABELS else 9, f.get("seq") or 0))
    return {"files": files}

@router.put("/{session_id}/library/files/{file_id}")
async def rename_library_file(session_id: str, file_id: str, payload: Dict[str, Any], db: AsyncIOMotorDatabase = Depends(get_database)):
    name = str(payload.get("displayName") or "").strip()[:150]
    if not name:
        raise HTTPException(status_code=422, detail="Name erforderlich")
    res = await db.library_files.update_one({"sessionId": session_id, "id": file_id, "isDeleted": False}, {"$set": {"displayName": name}})
    if res.matched_count == 0:
        res = await db.wiki_documents.update_one({"pages.id": file_id}, {"$set": {"pages.$.displayName": name}})
        if res.matched_count == 0:
            raise HTTPException(status_code=404, detail="Datei nicht gefunden")
    return {"ok": True, "displayName": name}

@router.post("/{session_id}/library/files")
async def upload_library_file(session_id: str, file: UploadFile = File(...), db: AsyncIOMotorDatabase = Depends(get_database)):
    return await _store_library_file(db, session_id, file, "upload")

@router.get("/{session_id}/library/files/{file_id}/content")
async def get_library_file(session_id: str, file_id: str, db: AsyncIOMotorDatabase = Depends(get_database)):
    record = await db.library_files.find_one({"sessionId": session_id, "id": file_id, "isDeleted": False}, {"_id": 0})
    if not record:
        raise HTTPException(status_code=404, detail="Datei nicht gefunden")
    data, _ = await asyncio.to_thread(get_object, record["storagePath"])
    return Response(content=data, media_type=record["contentType"], headers={"Cache-Control": "public, max-age=86400"})

@router.delete("/{session_id}/library/files/{file_id}")
async def delete_library_file(session_id: str, file_id: str, db: AsyncIOMotorDatabase = Depends(get_database)):
    res = await db.library_files.update_one({"sessionId": session_id, "id": file_id, "isDeleted": False}, {"$set": {"isDeleted": True}})
    if res.matched_count == 0:
        doc = await db.wiki_documents.find_one({"pages.id": file_id}, {"_id": 0, "id": 1, "pages.$": 1})
        if not doc:
            raise HTTPException(status_code=404, detail="Datei nicht gefunden")
        await db.wiki_documents.update_one({"id": doc["id"]}, {"$pull": {"pages": {"id": file_id}}})
        await db.wiki_documents.delete_one({"id": doc["id"], "pages": {"$size": 0}})
        (WIKI_IMAGES_DIR / doc["pages"][0].get("file_path", "_none_")).unlink(missing_ok=True)
        return {"ok": True}
    session = await db.sessions.find_one({"id": session_id}, {"_id": 0, "patronImageFileId": 1})
    if session and session.get("patronImageFileId") == file_id:
        await db.sessions.update_one({"id": session_id}, {"$unset": {"patronImageFileId": "", "patronPortrait": ""}})
        await sse_service.broadcast_to_session(session_id, {"type": "patron_updated"})
    return {"ok": True}

# =============================
# Patron Portrait (Gönner)
# =============================

@router.get("/{session_id}/patron")
async def get_patron(session_id: str, db: AsyncIOMotorDatabase = Depends(get_database)):
    doc = await db.sessions.find_one({"id": session_id}, {"_id": 0, "patronImageFileId": 1, "patronPortrait.contentType": 1, "patronFellowship": 1, "activePatronId": 1})
    if not doc:
        raise HTTPException(status_code=404, detail="Session nicht gefunden")
    file_id = doc.get("patronImageFileId")
    portrait_url = None
    if file_id:
        portrait_url = f"/api/sessions/{session_id}/library/files/{file_id}/content"
    elif doc.get("patronPortrait"):
        portrait_url = f"/api/sessions/{session_id}/patron/image"
    patron = None
    if doc.get("activePatronId"):
        patron = await db.library_wiki.find_one({"sessionId": session_id, "id": doc["activePatronId"]}, {"_id": 0, "id": 1, "name": 1, "ability": 1})
    return {"portraitUrl": portrait_url, "fellowship": doc.get("patronFellowship", ""), "activePatron": patron}

@router.post("/{session_id}/patron")
async def upload_patron(session_id: str, file: UploadFile = File(...), db: AsyncIOMotorDatabase = Depends(get_database)):
    record = await _store_library_file(db, session_id, file, "patron")
    await db.sessions.update_one({"id": session_id}, {"$set": {"patronImageFileId": record["id"]}})
    await sse_service.broadcast_to_session(session_id, {"type": "patron_updated"})
    return {"portraitUrl": f"/api/sessions/{session_id}/library/files/{record['id']}/content", "file": record}

@router.get("/{session_id}/patron/image")
async def get_patron_image(session_id: str, db: AsyncIOMotorDatabase = Depends(get_database)):
    """Legacy: base64 portrait from before object storage"""
    doc = await db.sessions.find_one({"id": session_id}, {"_id": 0, "patronPortrait": 1})
    if not doc or not doc.get("patronPortrait"):
        raise HTTPException(status_code=404, detail="Kein Portrait vorhanden")
    portrait = doc["patronPortrait"]
    return Response(content=base64.b64decode(portrait["data"]), media_type=portrait.get("contentType", "image/jpeg"))

@router.put("/{session_id}/patron/fields")
async def update_patron_fields(session_id: str, payload: Dict[str, Any], db: AsyncIOMotorDatabase = Depends(get_database)):
    update = {}
    if "fellowship" in payload:
        update["patronFellowship"] = payload["fellowship"]
    if "activePatronId" in payload:
        pid = payload["activePatronId"] or None
        if pid and not await db.library_wiki.find_one({"sessionId": session_id, "id": pid, "kind": "patron"}, {"_id": 1}):
            raise HTTPException(status_code=404, detail="Gönner nicht gefunden")
        update["activePatronId"] = pid
    if not update:
        raise HTTPException(status_code=400, detail="Keine Felder angegeben")
    result = await db.sessions.update_one({"id": session_id}, {"$set": update})
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Session nicht gefunden")
    await sse_service.broadcast_to_session(session_id, {"type": "patron_updated"})
    return {"ok": True}


# =============================
# Hunt Values (Jagdwert / Schwellenwert) — Session-global
# =============================

@router.get("/{session_id}/hunt")
async def get_hunt_values(session_id: str, db: AsyncIOMotorDatabase = Depends(get_database)):
    """Liest die Jagd- und Schwellenwerte der Session"""
    doc = await db.sessions.find_one({"id": session_id}, {"_id": 0, "jagdwert": 1, "schwellenwert": 1, "id": 1, "huntModifiers": 1})
    if not doc:
        raise HTTPException(status_code=404, detail="Session nicht gefunden")
    return {
        "jagdwert": doc.get("jagdwert", 0),
        "schwellenwert": doc.get("schwellenwert", 0),
        "huntModifiers": doc.get("huntModifiers", {"jagd": [], "schwelle": []})
    }

@router.put("/{session_id}/hunt")
async def update_hunt_values(session_id: str, payload: Dict[str, Any], db: AsyncIOMotorDatabase = Depends(get_database)):
    """DM aktualisiert die Jagd-/Schwellenwerte. Broadcast per SSE."""
    update = {}
    if "jagdwert" in payload:
        update["jagdwert"] = int(payload["jagdwert"])
    if "schwellenwert" in payload:
        update["schwellenwert"] = int(payload["schwellenwert"])
    
    if "huntModifiers" in payload:
        update["huntModifiers"] = payload["huntModifiers"]
    
    if not update:
        raise HTTPException(status_code=400, detail="Keine Werte angegeben")
    
    result = await db.sessions.update_one({"id": session_id}, {"$set": update})
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Session nicht gefunden")
    
    doc = await db.sessions.find_one({"id": session_id}, {"_id": 0, "jagdwert": 1, "schwellenwert": 1, "huntModifiers": 1})
    hunt_data = {"jagdwert": doc.get("jagdwert", 0), "schwellenwert": doc.get("schwellenwert", 0), "huntModifiers": doc.get("huntModifiers", {"jagd": [], "schwelle": []})}
    
    await sse_service.broadcast_to_session(session_id, {
        "type": "hunt_updated",
        "data": hunt_data
    })
    
    return {"ok": True, **hunt_data}

# =============================
# Online User Management (Heartbeat-basiert)
# =============================

def _is_fresh(last_hb: Optional[str], max_age: int = 45) -> bool:
    try:
        return bool(last_hb) and (datetime.now(timezone.utc) - datetime.fromisoformat(last_hb.replace('Z', '+00:00'))).total_seconds() <= max_age
    except ValueError:
        return False

@router.post("/{session_id}/protocol-draw")
async def draw_protocol_writer(session_id: str, data: Dict[str, Any], db: AsyncIOMotorDatabase = Depends(get_database)):
    for _ in range(5):
        doc = await db.sessions.find_one({"id": session_id}, {"_id": 0, "profiles": 1, "onlineUsers": 1, "heartbeats": 1, "lastProtocolWriterId": 1})
        if not doc:
            raise HTTPException(status_code=404, detail="Session nicht gefunden")
        drawer = next((p for p in doc.get("profiles", []) if p.get("id") == data.get("profileId")), None)
        if not drawer or drawer.get("role") != "dm":
            raise HTTPException(status_code=403, detail="Nur der Spielleiter darf auslosen")
        heartbeats = doc.get("heartbeats", {})
        online = {uid for uid in doc.get("onlineUsers", []) if _is_fresh(heartbeats.get(uid))}
        candidates = [p for p in doc.get("profiles", []) if p.get("id") in online or p.get("isBot")]
        if not candidates:
            raise HTTPException(status_code=400, detail="Niemand ist online")
        last_id = doc.get("lastProtocolWriterId")
        eligible = [p for p in candidates if p["id"] != last_id]
        if not eligible:
            raise HTTPException(status_code=400, detail="Nur der letzte Protokollant ist online – niemand anderes kann gezogen werden")
        winner = secrets.choice(eligible)
        res = await db.sessions.update_one({"id": session_id, "lastProtocolWriterId": last_id}, {"$set": {"lastProtocolWriterId": winner["id"]}})
        if res.modified_count:
            break
    else:
        raise HTTPException(status_code=409, detail="Gleichzeitige Auslosung – bitte erneut versuchen")
    result = {
        "drawId": str(uuid.uuid4()),
        "winnerId": winner["id"],
        "winnerName": winner.get("ingameName") or "Unbekannt",
        "candidates": [p.get("ingameName") or "Unbekannt" for p in candidates],
        "drawnBy": str(data.get("drawnBy") or "")[:80],
    }
    await db.protocol_draws.insert_one({"sessionId": session_id, "drawId": result["drawId"], "winnerId": winner["id"],
                                        "winnerName": result["winnerName"], "createdAt": datetime.now(timezone.utc).isoformat()})
    await sse_service.broadcast_to_session(session_id, {"type": "protocol_draw", "data": result})
    return result

@router.get("/{session_id}/protocol-draw/stats")
async def protocol_draw_stats(session_id: str, db: AsyncIOMotorDatabase = Depends(get_database)):
    draws = await db.protocol_draws.find({"sessionId": session_id}, {"_id": 0, "sessionId": 0}).sort("createdAt", -1).to_list(30)
    counts: Dict[str, Dict[str, Any]] = {}
    for d in draws:
        c = counts.setdefault(d["winnerId"], {"winnerId": d["winnerId"], "winnerName": d["winnerName"], "count": 0})
        c["count"] += 1
    return {"draws": draws, "counts": sorted(counts.values(), key=lambda c: (-c["count"], c["winnerName"].lower()))}

@router.post("/{session_id}/heartbeat")
async def user_heartbeat(session_id: str, data: dict, db: AsyncIOMotorDatabase = Depends(get_database)):
    """Heartbeat — hält den User online. Entfernt stale User (>45s ohne Heartbeat)."""
    profile_id = data.get("profileId")
    if not profile_id:
        raise HTTPException(status_code=400, detail="profileId is required")
    
    now = datetime.now(timezone.utc).isoformat()
    
    # Setze den User online mit Timestamp
    await db.sessions.update_one(
        {"id": session_id},
        {
            "$addToSet": {"onlineUsers": profile_id},
            "$set": {f"heartbeats.{profile_id}": now}
        }
    )
    
    # Stale-User-Cleanup: Entferne User die seit >45s keinen Heartbeat gesendet haben
    session_doc = await db.sessions.find_one({"id": session_id}, {"_id": 0, "onlineUsers": 1, "heartbeats": 1, "profiles": 1})
    if session_doc:
        heartbeats = session_doc.get("heartbeats", {})
        online_users = session_doc.get("onlineUsers", [])
        profiles = session_doc.get("profiles", [])
        stale_ids = []
        
        for uid in online_users:
            # Skip bots — they're always online
            profile = next((p for p in profiles if p.get("id") == uid), None)
            if profile and profile.get("isBot"):
                continue
            
            last_hb = heartbeats.get(uid)
            if not last_hb:
                stale_ids.append(uid)
                continue
            try:
                last_dt = datetime.fromisoformat(last_hb.replace('Z', '+00:00'))
                if (datetime.now(timezone.utc) - last_dt).total_seconds() > 45:
                    stale_ids.append(uid)
            except Exception:
                stale_ids.append(uid)
        
        if stale_ids:
            await db.sessions.update_one(
                {"id": session_id},
                {"$pull": {"onlineUsers": {"$in": stale_ids}}}
            )
            # Re-read online users after cleanup
            session_doc = await db.sessions.find_one({"id": session_id}, {"_id": 0, "onlineUsers": 1})
        
        await sse_service.broadcast_to_session(session_id, {
            "type": "online_users_updated",
            "data": {"onlineUsers": session_doc.get("onlineUsers", [])}
        })
    
    return {"ok": True}

@router.post("/{session_id}/online")
async def set_user_online(session_id: str, data: dict, db: AsyncIOMotorDatabase = Depends(get_database)):
    """Mark a user as online in the session"""
    try:
        profile_id = data.get("profileId")
        if not profile_id:
            raise HTTPException(status_code=400, detail="profileId is required")
        
        now = datetime.now(timezone.utc).isoformat()
        result = await db.sessions.update_one(
            {"id": session_id},
            {
                "$addToSet": {"onlineUsers": profile_id},
                "$set": {f"heartbeats.{profile_id}": now}
            }
        )
        
        if result.matched_count == 0:
            raise HTTPException(status_code=404, detail="Session nicht gefunden")
        
        session_doc = await db.sessions.find_one({"id": session_id}, {"_id": 0})
        if session_doc:
            await sse_service.broadcast_to_session(session_id, {
                "type": "online_users_updated",
                "data": {"onlineUsers": session_doc.get("onlineUsers", [])}
            })
        
        return {"success": True, "onlineUsers": session_doc.get("onlineUsers", [])}
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error setting user online: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/{session_id}/offline")
async def set_user_offline(session_id: str, data: dict, db: AsyncIOMotorDatabase = Depends(get_database)):
    """Mark a user as offline in the session"""
    try:
        profile_id = data.get("profileId")
        if not profile_id:
            raise HTTPException(status_code=400, detail="profileId is required")
        
        result = await db.sessions.update_one(
            {"id": session_id},
            {
                "$pull": {"onlineUsers": profile_id},
                "$unset": {f"heartbeats.{profile_id}": ""}
            }
        )
        
        if result.matched_count == 0:
            raise HTTPException(status_code=404, detail="Session nicht gefunden")
        
        session_doc = await db.sessions.find_one({"id": session_id}, {"_id": 0})
        if session_doc:
            await sse_service.broadcast_to_session(session_id, {
                "type": "online_users_updated",
                "data": {"onlineUsers": session_doc.get("onlineUsers", [])}
            })
        
        return {"success": True, "onlineUsers": session_doc.get("onlineUsers", [])}
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error setting user offline: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

@router.delete("/{session_id}/profiles/{profile_id}")
async def delete_profile(session_id: str, profile_id: str, db: AsyncIOMotorDatabase = Depends(get_database)):
    """Löscht ein Spieler-Profil aus der Session"""
    result = await db.sessions.update_one(
        {"id": session_id},
        {
            "$pull": {"profiles": {"id": profile_id}, "onlineUsers": profile_id},
            "$unset": {f"heartbeats.{profile_id}": ""}
        }
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Session nicht gefunden")
    
    await sse_service.broadcast_to_session(session_id, {
        "type": "profile_deleted",
        "data": {"profileId": profile_id}
    })
    return {"ok": True}

@router.delete("/{session_id}")
async def delete_session(session_id: str, password_data: dict, db: AsyncIOMotorDatabase = Depends(get_database)):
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

# =============================
# Helpers for export/import
# =============================

def _to_iso(value):
    if isinstance(value, datetime):
        if value.tzinfo is None:
            value = value.replace(tzinfo=timezone.utc)
        return value.isoformat()
    return value

async def _serialize_doc(doc: Dict[str, Any]) -> Dict[str, Any]:
    out: Dict[str, Any] = {}
    for k, v in doc.items():
        if k == "_id":
            continue
        if isinstance(v, list):
            out[k] = [await _serialize_doc(x) if isinstance(x, dict) else _to_iso(x) for x in v]
        elif isinstance(v, dict):
            out[k] = await _serialize_doc(v)
        else:
            out[k] = _to_iso(v)
    return out

# =============================
# Export/Import/Undo
# =============================

@router.get("/{session_id}/export")
async def export_session(session_id: str, db: AsyncIOMotorDatabase = Depends(get_database)):
    session_doc = await db.sessions.find_one({"id": session_id})
    if not session_doc:
        raise HTTPException(status_code=404, detail="Session nicht gefunden")

    overlays = await db.character_overlay.find({"sessionId": session_id}).to_list(length=None)
    notes = await db.character_notes.find({"sessionId": session_id}).to_list(length=None)
    logbook = await db.logbook_entries.find({"sessionId": session_id}).to_list(length=None)
    story = await db.stories.find_one({"sessionId": session_id})
    arena_enemies = await db.arena_enemies.find({"sessionId": session_id}).to_list(length=None)
    arena_active = await db.arena_active_enemies.find({"sessionId": session_id}).to_list(length=None)
    arena_status = await db.arena_combat_status.find_one({"sessionId": session_id})
    arena_archives = await db.arena_archives.find({"sessionId": session_id}).to_list(length=None)

    # Include Global Wiki Content in Export
    wiki_topics = await db.wiki_topics.find({}).to_list(length=None)
    wiki_articles = await db.wiki_articles.find({}).to_list(length=None)
    wiki_documents = await db.wiki_documents.find({}).to_list(length=None)

    # Encode wiki images as base64 for portable export
    wiki_images_dir = Path("/app/backend/uploads/wiki/images")
    serialized_wiki_docs = []
    for doc in wiki_documents:
        sdoc = await _serialize_doc(doc)
        pages_with_data = []
        for page in sdoc.get("pages", []):
            fp = page.get("file_path", "")
            img_path = wiki_images_dir / fp
            img_b64 = None
            if img_path.exists():
                try:
                    img_b64 = base64.b64encode(img_path.read_bytes()).decode("ascii")
                except Exception:
                    pass
            pages_with_data.append({**page, "image_data": img_b64})
        sdoc["pages"] = pages_with_data
        serialized_wiki_docs.append(sdoc)

    payload: Dict[str, Any] = {
        "meta": {
            "version": 1,
            "exportedAt": datetime.now(timezone.utc).isoformat(),
            "sourceSessionId": session_id,
        },
        "session": await _serialize_doc(session_doc),
        "overlays": [await _serialize_doc(x) for x in overlays],
        "notes": [await _serialize_doc(x) for x in notes],
        "logbookEntries": [await _serialize_doc(x) for x in logbook],
        "story": await _serialize_doc(story) if story else None,
        "arenaEnemies": [await _serialize_doc(x) for x in arena_enemies],
        "arenaActiveEnemies": [await _serialize_doc(x) for x in arena_active],
        "arenaCombatStatus": await _serialize_doc(arena_status) if arena_status else None,
        "arenaArchives": [await _serialize_doc(x) for x in arena_archives],
        "wikiTopics": [await _serialize_doc(x) for x in wiki_topics],
        "wikiArticles": [await _serialize_doc(x) for x in wiki_articles],
        "wikiDocuments": serialized_wiki_docs,
    }

    filename = f"session-{session_id}-backup-{datetime.now(timezone.utc).strftime('%Y%m%d-%H%M%S')}.json"
    return Response(
        content=json.dumps(payload, ensure_ascii=False, default=str),
        media_type="application/json",
        headers={
            "Content-Disposition": f"attachment; filename={filename}",
            "Cache-Control": "no-cache",
        },
    )


def _parse_datetime(val: Any) -> Any:
    if isinstance(val, str):
        try:
            if val.endswith('Z'):
                val = val.replace('Z', '+00:00')
            return datetime.fromisoformat(val)
        except Exception:
            return val
    return val

async def _archive_current_data(session_id: str, db: AsyncIOMotorDatabase, batch_id: str) -> Dict[str, int]:
    now = datetime.now(timezone.utc).isoformat()
    archived_session_id = f"{session_id}::archived::{batch_id}"
    counts = {"overlays": 0, "notes": 0, "logbookEntries": 0, "story": 0, "session": 0, "arenaEnemies": 0, "arenaActiveEnemies": 0, "arenaCombatStatus": 0, "arenaArchives": 0}

    res = await db.character_overlay.update_many({"sessionId": session_id}, {"$set": {"sessionId": archived_session_id, "archived": True, "archivedBatchId": batch_id, "archivedAt": now}})
    counts["overlays"] = res.modified_count

    res = await db.character_notes.update_many({"sessionId": session_id}, {"$set": {"sessionId": archived_session_id, "archived": True, "archivedBatchId": batch_id, "archivedAt": now}})
    counts["notes"] = res.modified_count

    res = await db.logbook_entries.update_many({"sessionId": session_id}, {"$set": {"sessionId": archived_session_id, "archived": True, "archivedBatchId": batch_id, "archivedAt": now}})
    counts["logbookEntries"] = res.modified_count

    story_doc = await db.stories.find_one({"sessionId": session_id})
    if story_doc:
        await db.stories.update_one({"sessionId": session_id}, {"$set": {"sessionId": archived_session_id, "archived": True, "archivedBatchId": batch_id, "archivedAt": now}})
        counts["story"] = 1

    res = await db.arena_enemies.update_many({"sessionId": session_id}, {"$set": {"sessionId": archived_session_id, "archived": True, "archivedBatchId": batch_id, "archivedAt": now}})
    counts["arenaEnemies"] = res.modified_count

    res = await db.arena_active_enemies.update_many({"sessionId": session_id}, {"$set": {"sessionId": archived_session_id, "archived": True, "archivedBatchId": batch_id, "archivedAt": now}})
    counts["arenaActiveEnemies"] = res.modified_count

    status_doc = await db.arena_combat_status.find_one({"sessionId": session_id})
    if status_doc:
        await db.arena_combat_status.update_one({"sessionId": session_id}, {"$set": {"sessionId": archived_session_id, "archived": True, "archivedBatchId": batch_id, "archivedAt": now}})
        counts["arenaCombatStatus"] = 1

    res = await db.arena_archives.update_many({"sessionId": session_id}, {"$set": {"sessionId": archived_session_id, "archived": True, "archivedBatchId": batch_id, "archivedAt": now}})
    counts["arenaArchives"] = res.modified_count

    sess = await db.sessions.find_one({"id": session_id})
    if sess:
        sess_copy = dict(sess)
        sess_copy.pop('_id', None)
        sess_copy["archivedBatchId"] = batch_id
        sess_copy["archivedAt"] = now
        await db.session_archives.insert_one(sess_copy)
        counts["session"] = 1

    return counts

async def _restore_archived(session_id: str, db: AsyncIOMotorDatabase, batch_id: str) -> Dict[str, int]:
    archived_session_id = f"{session_id}::archived::{batch_id}"
    counts = {"overlays": 0, "notes": 0, "logbookEntries": 0, "story": 0, "session": 0, "arenaEnemies": 0, "arenaActiveEnemies": 0, "arenaCombatStatus": 0, "arenaArchives": 0}

    res = await db.character_overlay.update_many({"sessionId": archived_session_id, "archivedBatchId": batch_id}, {"$set": {"sessionId": session_id}, "$unset": {"archived": "", "archivedBatchId": "", "archivedAt": ""}})
    counts["overlays"] = res.modified_count

    res = await db.character_notes.update_many({"sessionId": archived_session_id, "archivedBatchId": batch_id}, {"$set": {"sessionId": session_id}, "$unset": {"archived": "", "archivedBatchId": "", "archivedAt": ""}})
    counts["notes"] = res.modified_count

    res = await db.logbook_entries.update_many({"sessionId": archived_session_id, "archivedBatchId": batch_id}, {"$set": {"sessionId": session_id}, "$unset": {"archived": "", "archivedBatchId": "", "archivedAt": ""}})
    counts["logbookEntries"] = res.modified_count

    story_doc = await db.stories.find_one({"sessionId": archived_session_id, "archivedBatchId": batch_id})
    if story_doc:
        await db.stories.update_one({"sessionId": archived_session_id, "archivedBatchId": batch_id}, {"$set": {"sessionId": session_id}, "$unset": {"archived": "", "archivedBatchId": "", "archivedAt": ""}})
        counts["story"] = 1

    res = await db.arena_enemies.update_many({"sessionId": archived_session_id, "archivedBatchId": batch_id}, {"$set": {"sessionId": session_id}, "$unset": {"archived": "", "archivedBatchId": "", "archivedAt": ""}})
    counts["arenaEnemies"] = res.modified_count

    res = await db.arena_active_enemies.update_many({"sessionId": archived_session_id, "archivedBatchId": batch_id}, {"$set": {"sessionId": session_id}, "$unset": {"archived": "", "archivedBatchId": "", "archivedAt": ""}})
    counts["arenaActiveEnemies"] = res.modified_count

    status_doc = await db.arena_combat_status.find_one({"sessionId": archived_session_id, "archivedBatchId": batch_id})
    if status_doc:
        await db.arena_combat_status.update_one({"sessionId": archived_session_id, "archivedBatchId": batch_id}, {"$set": {"sessionId": session_id}, "$unset": {"archived": "", "archivedBatchId": "", "archivedAt": ""}})
        counts["arenaCombatStatus"] = 1

    res = await db.arena_archives.update_many({"sessionId": archived_session_id, "archivedBatchId": batch_id}, {"$set": {"sessionId": session_id}, "$unset": {"archived": "", "archivedBatchId": "", "archivedAt": ""}})
    counts["arenaArchives"] = res.modified_count

    arch = await db.session_archives.find_one({"id": session_id, "archivedBatchId": batch_id})
    if arch:
        arch.pop('_id', None)
        await db.sessions.update_one({"id": session_id}, {"$set": {
            "partyName": arch.get("partyName"),
            "dmName": arch.get("dmName"),
            "password": arch.get("password"),
            "profiles": arch.get("profiles", []),
            "createdAt": _parse_datetime(arch.get("createdAt")) if arch.get("createdAt") else datetime.now(timezone.utc),
        }})
        counts["session"] = 1
    return counts

async def _delete_imported(db: AsyncIOMotorDatabase, batch_id: str) -> Dict[str, int]:
    counts = {"overlays": 0, "notes": 0, "logbookEntries": 0, "story": 0, "arenaEnemies": 0, "arenaActiveEnemies": 0, "arenaCombatStatus": 0, "arenaArchives": 0}
    res = await db.character_overlay.delete_many({"importBatchId": batch_id})
    counts["overlays"] = res.deleted_count
    res = await db.character_notes.delete_many({"importBatchId": batch_id})
    counts["notes"] = res.deleted_count
    res = await db.logbook_entries.delete_many({"importBatchId": batch_id})
    counts["logbookEntries"] = res.deleted_count
    res = await db.stories.delete_many({"importBatchId": batch_id})
    counts["story"] = res.deleted_count
    res = await db.arena_enemies.delete_many({"importBatchId": batch_id})
    counts["arenaEnemies"] = res.deleted_count
    res = await db.arena_active_enemies.delete_many({"importBatchId": batch_id})
    counts["arenaActiveEnemies"] = res.deleted_count
    res = await db.arena_combat_status.delete_many({"importBatchId": batch_id})
    counts["arenaCombatStatus"] = res.deleted_count
    res = await db.arena_archives.delete_many({"importBatchId": batch_id})
    counts["arenaArchives"] = res.deleted_count
    return counts

@router.post("/{session_id}/import")
async def import_session(session_id: str, payload: Dict[str, Any], mode: str = "replace", db: AsyncIOMotorDatabase = Depends(get_database)):
    if mode not in ("replace", "merge"):
        raise HTTPException(status_code=400, detail="Ungültiger Modus. Erlaubt: replace, merge")

    meta = payload.get("meta", {})
    version = meta.get("version")
    if version != 1:
        raise HTTPException(status_code=400, detail="Unsupported export version")

    batch_id = str(uuid.uuid4())
    now = datetime.now(timezone.utc)

    await db.session_imports.insert_one({
        "id": str(uuid.uuid4()),
        "sessionId": session_id,
        "batchId": batch_id,
        "mode": mode,
        "status": "in_progress",
        "startedAt": now,
    })

    try:
        if mode == "replace":
            await _archive_current_data(session_id, db, batch_id)
            # For Wiki: Since it's global, we might not want to archive global data per session import.
            # But the user wants "Library" to be part of export.
            # Strategy: Import Wiki Topics/Articles if they don't exist (by ID).
            # If they exist, maybe update? Or skip?
            # Let's use Upsert based on ID.

        session_data = payload.get("session") or {}
        existing = await db.sessions.find_one({"id": session_id})
        if not existing:
            raise HTTPException(status_code=404, detail="Ziel-Session nicht gefunden")

        to_set: Dict[str, Any] = {}
        for field in ("partyName", "dmName", "password", "profiles"):
            if field in session_data:
                to_set[field] = session_data[field]
        if "createdAt" in session_data:
            to_set["createdAt"] = _parse_datetime(session_data["createdAt"]) or now
        if to_set:
            await db.sessions.update_one({"id": session_id}, {"$set": to_set})

        overlays = payload.get("overlays", [])
        for ov in overlays:
            doc = {
                'sessionId': session_id,
                'playerId': ov.get('playerId'),
                'values': ov.get('values', {}),
                'createdAt': ov.get('createdAt') or now.isoformat(),
                'updatedAt': ov.get('updatedAt') or now.isoformat(),
                'importBatchId': batch_id,
            }
            await db.character_overlay.insert_one(doc)

        notes = payload.get("notes", [])
        for nt in notes:
            doc = {
                'id': nt.get('id') or str(uuid.uuid4()),
                'sessionId': session_id,
                'playerId': nt.get('playerId'),
                'content': nt.get('content', ''),
                'createdAt': nt.get('createdAt') or now.isoformat(),
                'updatedAt': nt.get('updatedAt') or now.isoformat(),
                'importBatchId': batch_id,
            }
            await db.character_notes.insert_one(doc)

        entries = payload.get("logbookEntries", [])
        for en in entries:
            doc = {
                'id': en.get('id') or str(uuid.uuid4()),
                'sessionId': session_id,
                'content': en.get('content', ''),
                'authorName': en.get('authorName', ''),
                'authorRole': en.get('authorRole', ''),
                'createdAt': _parse_datetime(en.get('createdAt')) or now,
                'updatedAt': _parse_datetime(en.get('updatedAt')) or now,
                'importBatchId': batch_id,
            }
            await db.logbook_entries.insert_one(doc)

        story = payload.get("story")
        if story:
            doc = dict(story)
            doc.pop('_id', None)
            doc['sessionId'] = session_id
            doc['createdAt'] = _parse_datetime(doc.get('createdAt') or doc.get('created_at')) or now
            doc['updatedAt'] = _parse_datetime(doc.get('updatedAt') or doc.get('updated_at')) or now
            doc['importBatchId'] = batch_id
            # Bereinige alte snake_case Felder falls vorhanden
            doc.pop('created_at', None)
            doc.pop('updated_at', None)
            doc.pop('dm_name', None)
            doc.pop('session_id', None)
            await db.stories.insert_one(doc)

        arena = payload.get("arenaEnemies", [])
        for ar in arena:
            doc = {
                'id': ar.get('id') or str(uuid.uuid4()),
                'sessionId': session_id,
                'name': ar.get('name', ''),
                'klassifizierung': ar.get('klassifizierung', ''),
                'eigenschaften': ar.get('eigenschaften', ''),
                'attributsstufe': ar.get('attributsstufe', ''),
                'ausdauer': ar.get('ausdauer', ''),
                'macht': ar.get('macht', ''),
                'hassEntschlossenheit': ar.get('hassEntschlossenheit', ''),
                'hassEntschlossenheitType': ar.get('hassEntschlossenheitType', 'Entschlossenheit'),
                'parade': ar.get('parade', ''),
                'ruestung': ar.get('ruestung', ''),
                'kampffaehigkeiten': ar.get('kampffaehigkeiten', ''),
                'grausameFaehigkeiten': ar.get('grausameFaehigkeiten', ''),
                'createdAt': _parse_datetime(ar.get('createdAt')) or now,
                'updatedAt': _parse_datetime(ar.get('updatedAt')) or now,
                'importBatchId': batch_id,
            }
            await db.arena_enemies.insert_one(doc)

        arena_active = payload.get("arenaActiveEnemies", [])
        for ar in arena_active:
            doc = {
                'id': ar.get('id') or str(uuid.uuid4()),
                'sessionId': session_id,
                'originalId': ar.get('originalId'),
                'name': ar.get('name', ''),
                'klassifizierung': ar.get('klassifizierung', ''),
                'displayName': ar.get('displayName', ''),
                'eigenschaften': ar.get('eigenschaften', ''),
                'attributsstufe': ar.get('attributsstufe', ''),
                'ausdauer': ar.get('ausdauer', ''),
                'macht': ar.get('macht', ''),
                'hassEntschlossenheit': ar.get('hassEntschlossenheit', ''),
                'hassEntschlossenheitType': ar.get('hassEntschlossenheitType', 'Entschlossenheit'),
                'parade': ar.get('parade', ''),
                'ruestung': ar.get('ruestung', ''),
                'kampffaehigkeiten': ar.get('kampffaehigkeiten', ''),
                'grausameFaehigkeiten': ar.get('grausameFaehigkeiten', ''),
                'createdAt': _parse_datetime(ar.get('createdAt')) or now,
                'updatedAt': _parse_datetime(ar.get('updatedAt')) or now,
                'importBatchId': batch_id,
            }
            await db.arena_active_enemies.insert_one(doc)

        arena_status = payload.get("arenaCombatStatus")
        if arena_status:
            doc = {
                'sessionId': session_id,
                'combatActive': arena_status.get('combatActive', False),
                'updatedAt': _parse_datetime(arena_status.get('updatedAt')) or now,
                'importBatchId': batch_id,
            }
            await db.arena_combat_status.insert_one(doc)

        # Import Arena Archives (vergangene Events)
        arena_archives = payload.get("arenaArchives", [])
        for arch in arena_archives:
            arch_id = arch.get("id") or str(uuid.uuid4())
            arch.pop("_id", None)
            arch["sessionId"] = session_id
            arch["archivedAt"] = _parse_datetime(arch.get("archivedAt")) or now
            arch["importBatchId"] = batch_id
            arch["id"] = arch_id
            await db.arena_archives.insert_one(arch)

        # Import Wiki Content (Global)
        wiki_topics = payload.get("wikiTopics", [])
        for topic in wiki_topics:
            topic_id = topic.get("id")
            if topic_id:
                topic["createdAt"] = _parse_datetime(topic.get("createdAt")) or now
                topic.pop("_id", None)
                await db.wiki_topics.update_one({"id": topic_id}, {"$set": topic}, upsert=True)
        
        wiki_articles = payload.get("wikiArticles", [])
        for article in wiki_articles:
            article_id = article.get("id")
            if article_id:
                article["createdAt"] = _parse_datetime(article.get("createdAt")) or now
                article["updatedAt"] = _parse_datetime(article.get("updatedAt")) or now
                article.pop("_id", None)
                await db.wiki_articles.update_one({"id": article_id}, {"$set": article}, upsert=True)

        # Import Wiki Documents (Rulebooks with images)
        wiki_images_dir = Path("/app/backend/uploads/wiki/images")
        wiki_images_dir.mkdir(parents=True, exist_ok=True)
        wiki_documents = payload.get("wikiDocuments", [])
        for wdoc in wiki_documents:
            doc_id = wdoc.get("id")
            if not doc_id:
                continue
            # Restore image files from base64
            clean_pages = []
            for page in wdoc.get("pages", []):
                img_data = page.pop("image_data", None)
                fp = page.get("file_path", "")
                if img_data and fp:
                    try:
                        (wiki_images_dir / fp).write_bytes(base64.b64decode(img_data))
                    except Exception as e:
                        logger.warning(f"Failed to restore image {fp}: {e}")
                clean_pages.append(page)
            wdoc["pages"] = clean_pages
            wdoc["createdAt"] = _parse_datetime(wdoc.get("createdAt")) or now
            wdoc.pop("_id", None)
            await db.wiki_documents.update_one({"id": doc_id}, {"$set": wdoc}, upsert=True)

        await db.session_imports.update_one({"sessionId": session_id, "batchId": batch_id}, {"$set": {"status": "completed", "finishedAt": datetime.now(timezone.utc)}})

        return {
            "message": "Import erfolgreich",
            "batchId": batch_id,
            "counts": {
                "overlays": len(overlays),
                "notes": len(notes),
                "logbookEntries": len(entries),
                "story": 1 if story else 0,
                "arenaEnemies": len(arena),
                "arenaActiveEnemies": len(arena_active),
                "arenaCombatStatus": 1 if arena_status else 0,
                "arenaArchives": len(arena_archives),
                "wikiTopics": len(wiki_topics),
                "wikiArticles": len(wiki_articles),
                "wikiDocuments": len(wiki_documents),
            }
        }

    except Exception as e:
        logger.error(f"Import failed for session {session_id}: {e}")
        await _delete_imported(db, batch_id)
        await _restore_archived(session_id, db, batch_id)
        await db.session_imports.update_one({"sessionId": session_id, "batchId": batch_id}, {"$set": {"status": "failed", "failedAt": datetime.now(timezone.utc), "error": str(e)}})
        raise HTTPException(status_code=500, detail=f"Import fehlgeschlagen und zurückgerollt: {e}")

@router.post("/{session_id}/import/undo")
async def undo_last_import(session_id: str, db: AsyncIOMotorDatabase = Depends(get_database)):
    last = await db.session_imports.find({"sessionId": session_id, "status": "completed"}).sort("finishedAt", -1).to_list(length=1)
    if not last:
        raise HTTPException(status_code=404, detail="Kein abgeschlossener Import gefunden")
    imp = last[0]
    batch_id = imp["batchId"]

    del_counts = await _delete_imported(db, batch_id)
    res_counts = await _restore_archived(session_id, db, batch_id)
    
    # Note: Global Wiki content is NOT undone currently because it's shared/global and upserted.
    # Restoring it would require tracking previous state of global wiki, which is complex.
    # For now, we only undo session-specific data.

    await db.session_imports.update_one({"sessionId": session_id, "batchId": batch_id}, {"$set": {"status": "undone", "undoneAt": datetime.now(timezone.utc)}})

    return {
        "message": "Letzter Import rückgängig gemacht (Globale Wiki-Daten bleiben erhalten)",
        "batchId": batch_id,
        "deleted": del_counts,
        "restored": res_counts,
    }

# =============================
# Arena Enemies CRUD (persist)
# =============================

@router.get("/{session_id}/arena/enemies")
async def list_arena_enemies(session_id: str, db: AsyncIOMotorDatabase = Depends(get_database)):
    docs = await db.arena_enemies.find({"sessionId": session_id, "archived": {"$ne": True}}).sort("updatedAt", -1).to_list(length=None)
    out = []
    for d in docs:
        d.pop('_id', None)
        out.append(d)
    return out

@router.post("/{session_id}/arena/enemies")
async def create_arena_enemy(session_id: str, payload: Dict[str, Any], db: AsyncIOMotorDatabase = Depends(get_database)):
    now = datetime.now(timezone.utc)
    doc = {
        'id': payload.get('id') or str(uuid.uuid4()),
        'sessionId': session_id,
        'name': payload.get('name', ''),
        'creatureType': payload.get('creatureType', 'enemy'),
        'klassifizierung': payload.get('klassifizierung', ''),
        'eigenschaften': payload.get('eigenschaften', ''),
        'attributsstufe': payload.get('attributsstufe', ''),
        'ausdauer': payload.get('ausdauer', ''),
        'macht': payload.get('macht', ''),
        'hassEntschlossenheit': payload.get('hassEntschlossenheit', ''),
        'hassEntschlossenheitType': payload.get('hassEntschlossenheitType', 'Entschlossenheit'),
        'parade': payload.get('parade', ''),
        'ruestung': payload.get('ruestung', ''),
        'kampffaehigkeiten': payload.get('kampffaehigkeiten', ''),
        'grausameFaehigkeiten': payload.get('grausameFaehigkeiten', ''),
        'createdAt': now,
        'updatedAt': now,
    }
    await db.arena_enemies.insert_one(doc)
    doc.pop('_id', None)
    return doc

@router.put("/{session_id}/arena/enemies/{enemy_id}")
async def update_arena_enemy(session_id: str, enemy_id: str, payload: Dict[str, Any], db: AsyncIOMotorDatabase = Depends(get_database)):
    now = datetime.now(timezone.utc)
    update = {
        'name': payload.get('name', ''),
        'creatureType': payload.get('creatureType', 'enemy'),
        'klassifizierung': payload.get('klassifizierung', ''),
        'eigenschaften': payload.get('eigenschaften', ''),
        'attributsstufe': payload.get('attributsstufe', ''),
        'ausdauer': payload.get('ausdauer', ''),
        'macht': payload.get('macht', ''),
        'hassEntschlossenheit': payload.get('hassEntschlossenheit', ''),
        'hassEntschlossenheitType': payload.get('hassEntschlossenheitType', 'Entschlossenheit'),
        'parade': payload.get('parade', ''),
        'ruestung': payload.get('ruestung', ''),
        'kampffaehigkeiten': payload.get('kampffaehigkeiten', ''),
        'grausameFaehigkeiten': payload.get('grausameFaehigkeiten', ''),
        'updatedAt': now,
    }
    await db.arena_enemies.update_one({'sessionId': session_id, 'id': enemy_id}, {'$set': update})
    doc = await db.arena_enemies.find_one({'sessionId': session_id, 'id': enemy_id})
    if not doc:
        raise HTTPException(status_code=404, detail='Gegner nicht gefunden')
    doc.pop('_id', None)
    return doc

@router.delete("/{session_id}/arena/enemies/{enemy_id}")
async def delete_arena_enemy(session_id: str, enemy_id: str, db: AsyncIOMotorDatabase = Depends(get_database)):
    res = await db.arena_enemies.delete_one({'sessionId': session_id, 'id': enemy_id})
    if res.deleted_count == 0:
        raise HTTPException(status_code=404, detail='Gegner nicht gefunden')
    return {"message": "Gegner gelöscht", "id": enemy_id}

# =============================
# Arena Combat Management
# =============================


# =============================
# Music Saved Tracks
# =============================

@router.get("/{session_id}/music/tracks")
async def list_saved_tracks(session_id: str, db: AsyncIOMotorDatabase = Depends(get_database)):
    """Listet alle gespeicherten Tracks einer Session"""
    docs = await db.music_tracks.find({"sessionId": session_id}).sort("createdAt", 1).to_list(length=None)
    for d in docs:
        d.pop('_id', None)
    return docs

@router.post("/{session_id}/music/tracks")
async def save_track(session_id: str, payload: Dict[str, Any], db: AsyncIOMotorDatabase = Depends(get_database)):
    """Speichert einen Track für Schnellzugriff"""
    now = datetime.now(timezone.utc)
    doc = {
        "id": str(uuid.uuid4()),
        "sessionId": session_id,
        "videoId": payload.get("videoId", ""),
        "title": payload.get("title", ""),
        "url": payload.get("url", ""),
        "createdAt": now,
    }
    await db.music_tracks.insert_one(doc)
    doc.pop('_id', None)
    return doc

@router.delete("/{session_id}/music/tracks/{track_id}")
async def delete_saved_track(session_id: str, track_id: str, db: AsyncIOMotorDatabase = Depends(get_database)):
    """Löscht einen gespeicherten Track"""
    await db.music_tracks.delete_one({"id": track_id, "sessionId": session_id})
    return {"ok": True}

# =============================
# Session Events (Multi-Event System)
# =============================

@router.get("/{session_id}/events")
async def list_events(session_id: str, db: AsyncIOMotorDatabase = Depends(get_database)):
    """Listet alle Events einer Session (aktive + archivierte)"""
    docs = await db.session_events.find({"sessionId": session_id}).sort("createdAt", -1).to_list(length=None)
    for d in docs:
        d.pop('_id', None)
    return docs

@router.post("/{session_id}/events")
async def create_event(session_id: str, request: Request, db: AsyncIOMotorDatabase = Depends(get_database)):
    """Erstellt ein neues Event (Kampf/Reise)"""
    payload = await request.json()
    now = datetime.now(timezone.utc)
    doc = {
        "id": str(uuid.uuid4()),
        "sessionId": session_id,
        "eventType": payload.get("eventType", "kampf"),
        "status": "vorbereitung",
        "eventName": payload.get("eventName", ""),
        "createdAt": now,
        "updatedAt": now,
    }
    await db.session_events.insert_one(doc)
    doc.pop('_id', None)
    
    await sse_service.broadcast_to_session(session_id, {
        "type": "event_created",
        "data": {**doc, "createdAt": now.isoformat(), "updatedAt": now.isoformat()}
    })
    return doc

@router.put("/{session_id}/events/{event_id}")
async def update_event(session_id: str, event_id: str, request: Request, db: AsyncIOMotorDatabase = Depends(get_database)):
    """Aktualisiert ein Event (Name, Status, Rollen, Erschöpfung, Ereignisse, Tagebuch, Reaktionen, aktuelle Würfe etc.)"""
    payload = await request.json()
    now = datetime.now(timezone.utc)
    update = {"updatedAt": now}
    for field in ("eventName", "status", "startPoint", "destination", "days", "currentDayId", "roles", "exhaustion", "ereignisse", "tagebuch", "reactions", "currentRoll"):
        if field in payload:
            update[field] = payload[field]
    
    await db.session_events.update_one(
        {"id": event_id, "sessionId": session_id},
        {"$set": update}
    )
    
    await sse_service.broadcast_to_session(session_id, {
        "type": "event_updated",
        "data": {"id": event_id, **update, "updatedAt": now.isoformat()}
    })
    
    doc = await db.session_events.find_one({"id": event_id, "sessionId": session_id})
    if doc:
        doc.pop('_id', None)
    return doc or {"id": event_id}

@router.post("/{session_id}/events/{event_id}/archive")
async def archive_event(session_id: str, event_id: str, request: Request, db: AsyncIOMotorDatabase = Depends(get_database)):
    """Archiviert ein Event und seine zugehoerigen Arena-Daten"""
    payload = await request.json()
    now = datetime.now(timezone.utc)
    event_name = payload.get("eventName", "Unbenanntes Ereignis")

    # Hole Event-Daten
    event_doc = await db.session_events.find_one({"id": event_id, "sessionId": session_id})
    event_type = event_doc.get("eventType", "kampf") if event_doc else "kampf"

    # Sammle Arena-Daten fuer dieses Event
    active_enemies = await db.arena_active_enemies.find(
        {"sessionId": session_id, "eventId": event_id}
    ).to_list(length=None)
    for e in active_enemies:
        e.pop('_id', None)

    positions_doc = await db.arena_combat_positions.find_one(
        {"sessionId": session_id, "eventId": event_id}
    )
    positions = positions_doc.get("positions", {}) if positions_doc else {}

    # Archiv-Eintrag erstellen
    archive_doc = {
        "id": str(uuid.uuid4()),
        "sessionId": session_id,
        "eventId": event_id,
        "eventName": event_name,
        "eventType": event_type,
        "archivedAt": now,
        "enemies": active_enemies,
        "positions": positions,
    }
    await db.arena_archives.insert_one(archive_doc)

    # Arena-Daten dieses Events loeschen
    await db.arena_active_enemies.delete_many({"sessionId": session_id, "eventId": event_id})
    await db.arena_combat_positions.delete_many({"sessionId": session_id, "eventId": event_id})

    # Event-Status auf archiviert setzen
    await db.session_events.update_one(
        {"id": event_id, "sessionId": session_id},
        {"$set": {"status": "archiviert", "eventName": event_name, "updatedAt": now}}
    )

    await sse_service.broadcast_to_session(session_id, {
        "type": "event_archived",
        "data": {"eventId": event_id, "eventName": event_name, "archivedAt": now.isoformat()}
    })

    return {"message": "Event archiviert", "archiveId": archive_doc["id"]}

# =============================
# Music State (DM → Players via SSE)
# =============================

@router.put("/{session_id}/music")
async def update_music_state(session_id: str, payload: Dict[str, Any], db: AsyncIOMotorDatabase = Depends(get_database)):
    """DM sendet den aktuellen Musik-State, der per SSE an alle Spieler gebroadcastet wird."""
    music_state = {
        "videoId": payload.get("videoId"),
        "isPlaying": payload.get("isPlaying", False),
        "currentTime": payload.get("currentTime", 0),
        "videoTitle": payload.get("videoTitle", ""),
        "url": payload.get("url", ""),
        "radioName": payload.get("radioName", "Zwerg Radio"),
    }
    
    await sse_service.broadcast_to_session(session_id, {
        "type": "music_state",
        "data": music_state
    })
    
    return {"ok": True}

@router.get("/{session_id}/arena/combat-status")
async def get_combat_status(session_id: str, db: AsyncIOMotorDatabase = Depends(get_database)):
    """Gibt den aktuellen Kampf-Status zurück"""
    status_doc = await db.arena_combat_status.find_one({"sessionId": session_id})
    if not status_doc:
        # Standardwert: Kampf nicht aktiv
        return {"sessionId": session_id, "combatActive": False, "eventType": "kampf", "updatedAt": datetime.now(timezone.utc).isoformat()}
    status_doc.pop('_id', None)
    return status_doc

@router.post("/{session_id}/arena/combat/start")
async def start_combat(session_id: str, db: AsyncIOMotorDatabase = Depends(get_database)):
    """Startet den Kampf (macht Arena für Spieler sichtbar)"""
    now = datetime.now(timezone.utc)
    await db.arena_combat_status.update_one(
        {"sessionId": session_id},
        {"$set": {"sessionId": session_id, "combatActive": True, "updatedAt": now}},
        upsert=True
    )
    return {"sessionId": session_id, "combatActive": True, "updatedAt": now.isoformat()}

@router.post("/{session_id}/arena/combat/end")
async def end_combat(session_id: str, db: AsyncIOMotorDatabase = Depends(get_database)):
    """Setzt Arena auf Vorbereitung zurück – leert alle Spieler-Positionen und sendet SSE"""
    now = datetime.now(timezone.utc)
    await db.arena_combat_status.update_one(
        {"sessionId": session_id},
        {"$set": {"sessionId": session_id, "combatActive": False, "updatedAt": now}},
        upsert=True
    )
    # Positionen leeren → alle Spieler werden gekickt
    await db.arena_combat_positions.update_one(
        {"sessionId": session_id},
        {"$set": {"positions": {}, "updatedAt": now}},
        upsert=True
    )
    # SSE: alle Clients über Reset informieren
    await sse_service.broadcast_to_session(session_id, {
        "type": "arena_combat_reset",
        "sessionId": session_id,
    })
    return {"sessionId": session_id, "combatActive": False, "updatedAt": now.isoformat()}

@router.post("/{session_id}/arena/combat/close")
async def close_combat_and_archive(session_id: str, payload: Dict[str, Any], db: AsyncIOMotorDatabase = Depends(get_database)):
    """Beendet den Kampf, archiviert ihn unter einem Ereignis-Namen und setzt die Arena zurück"""
    now = datetime.now(timezone.utc)
    event_name = payload.get("eventName", "Unbenanntes Ereignis").strip() or "Unbenanntes Ereignis"

    # Snapshot der aktiven Gegner
    active_enemies = await db.arena_active_enemies.find({"sessionId": session_id}).to_list(length=None)
    for e in active_enemies:
        e.pop('_id', None)

    # Snapshot der Positionen
    positions_doc = await db.arena_combat_positions.find_one({"sessionId": session_id})
    positions = positions_doc.get("positions", {}) if positions_doc else {}

    # Lese aktuellen Event-Typ
    combat_status = await db.arena_combat_status.find_one({"sessionId": session_id})
    event_type = combat_status.get("eventType", "kampf") if combat_status else "kampf"

    # Archiv-Eintrag erstellen
    archive_doc = {
        "id": str(uuid.uuid4()),
        "sessionId": session_id,
        "eventName": event_name,
        "eventType": event_type,
        "archivedAt": now,
        "enemies": active_enemies,
        "positions": positions,
    }
    await db.arena_archives.insert_one(archive_doc)
    archive_doc.pop('_id', None)

    # Arena zurücksetzen: aktive Gegner & Positionen löschen
    await db.arena_active_enemies.delete_many({"sessionId": session_id})
    await db.arena_combat_positions.update_one(
        {"sessionId": session_id},
        {"$set": {"positions": {}, "updatedAt": now}},
        upsert=True
    )

    # Kampf-Status auf inaktiv setzen und eventType leeren
    await db.arena_combat_status.update_one(
        {"sessionId": session_id},
        {"$set": {"sessionId": session_id, "combatActive": False, "eventType": "", "updatedAt": now}},
        upsert=True
    )

    # SSE Broadcast
    await sse_service.broadcast_to_session(session_id, {
        "type": "arena_combat_closed",
        "sessionId": session_id,
        "eventName": event_name,
        "archiveId": archive_doc["id"],
    })

    return {"message": "Kampf archiviert und Arena zurückgesetzt", "archive": archive_doc}

@router.get("/{session_id}/arena/archives")
async def list_arena_archives(session_id: str, db: AsyncIOMotorDatabase = Depends(get_database)):
    """Listet alle archivierten Kämpfe für die Session"""
    docs = await db.arena_archives.find({"sessionId": session_id}).sort("archivedAt", -1).to_list(length=None)
    out = []
    for d in docs:
        d.pop('_id', None)
        if isinstance(d.get("archivedAt"), datetime):
            d["archivedAt"] = d["archivedAt"].isoformat()
        out.append(d)
    return out

@router.delete("/{session_id}/arena/archives/{archive_id}")
async def delete_arena_archive(session_id: str, archive_id: str, db: AsyncIOMotorDatabase = Depends(get_database)):
    """Löscht einen archivierten Eintrag aus der Event-Historie"""
    await db.arena_archives.delete_one({"id": archive_id, "sessionId": session_id})
    return {"status": "deleted"}

# =============================
# Arena Active Enemies (im Kampf)
# =============================

@router.get("/{session_id}/arena/active-enemies")
async def list_active_arena_enemies(session_id: str, db: AsyncIOMotorDatabase = Depends(get_database)):
    """Listet alle Gegner auf, die aktuell im Arena-Kampf sind. Optional per eventId filtern."""
    from fastapi import Query
    # Check for eventId query param  
    from starlette.requests import Request
    import inspect
    # Simple approach: get all, frontend filters by eventId
    docs = await db.arena_active_enemies.find({"sessionId": session_id}).sort("createdAt", 1).to_list(length=None)
    out = []
    for d in docs:
        d.pop('_id', None)
        out.append(d)
    return out

@router.post("/{session_id}/arena/active-enemies")
async def add_enemy_to_arena(session_id: str, payload: Dict[str, Any], db: AsyncIOMotorDatabase = Depends(get_database)):
    """Fügt einen Gegner zur aktiven Arena hinzu (Kopie aus Bibliothek)"""
    now = datetime.now(timezone.utc)
    
    # Wenn keine Klassifizierung angegeben, nutze den Namen
    klassifizierung = payload.get('klassifizierung', '') or payload.get('name', '')
    
    doc = {
        'id': payload.get('id') or str(uuid.uuid4()),
        'sessionId': session_id,
        'eventId': payload.get('eventId', ''),
        'originalId': payload.get('originalId'),
        'name': payload.get('name', ''),
        'creatureType': payload.get('creatureType', 'enemy'),
        'klassifizierung': klassifizierung,
        'displayName': payload.get('displayName', ''),
        'eigenschaften': payload.get('eigenschaften', ''),
        'attributsstufe': payload.get('attributsstufe', ''),
        'ausdauer': payload.get('ausdauer', ''),
        'macht': payload.get('macht', ''),
        'hassEntschlossenheit': payload.get('hassEntschlossenheit', ''),
        'hassEntschlossenheitType': payload.get('hassEntschlossenheitType', 'Entschlossenheit'),
        'parade': payload.get('parade', ''),
        'ruestung': payload.get('ruestung', ''),
        'kampffaehigkeiten': payload.get('kampffaehigkeiten', ''),
        'grausameFaehigkeiten': payload.get('grausameFaehigkeiten', ''),
        'createdAt': now,
        'updatedAt': now,
    }
    await db.arena_active_enemies.insert_one(doc)
    doc.pop('_id', None)
    
    # SSE Broadcast für Echtzeit-Sync - convert datetime to ISO string for JSON serialization
    sse_doc = {**doc, 'createdAt': now.isoformat(), 'updatedAt': now.isoformat()}
    await sse_service.broadcast_to_session(session_id, {
        "type": "arena_enemy_added",
        "sessionId": session_id,
        "enemy": sse_doc
    })
    
    return doc

@router.put("/{session_id}/arena/active-enemies/{enemy_id}")
async def update_active_enemy(session_id: str, enemy_id: str, payload: Dict[str, Any], db: AsyncIOMotorDatabase = Depends(get_database)):
    """Aktualisiert einen aktiven Arena-Gegner (inline edits)"""
    now = datetime.now(timezone.utc)
    update = {
        'name': payload.get('name', ''),
        'creatureType': payload.get('creatureType', 'enemy'),
        'klassifizierung': payload.get('klassifizierung', ''),
        'eigenschaften': payload.get('eigenschaften', ''),
        'attributsstufe': payload.get('attributsstufe', ''),
        'displayName': payload.get('displayName', ''),
        'ausdauer': payload.get('ausdauer', ''),
        'macht': payload.get('macht', ''),
        'hassEntschlossenheit': payload.get('hassEntschlossenheit', ''),
        'hassEntschlossenheitType': payload.get('hassEntschlossenheitType', 'Entschlossenheit'),
        'parade': payload.get('parade', ''),
        'ruestung': payload.get('ruestung', ''),
        'kampffaehigkeiten': payload.get('kampffaehigkeiten', ''),
        'grausameFaehigkeiten': payload.get('grausameFaehigkeiten', ''),
        'updatedAt': now,
    }
    await db.arena_active_enemies.update_one({'sessionId': session_id, 'id': enemy_id}, {'$set': update})
    doc = await db.arena_active_enemies.find_one({'sessionId': session_id, 'id': enemy_id})
    if not doc:
        raise HTTPException(status_code=404, detail='Aktiver Gegner nicht gefunden')
    doc.pop('_id', None)
    
    # SSE Broadcast für Echtzeit-Sync - serialize datetime fields for JSON
    sse_doc = {**doc}
    for key in ['createdAt', 'updatedAt']:
        if key in sse_doc and isinstance(sse_doc[key], datetime):
            sse_doc[key] = sse_doc[key].isoformat()
    await sse_service.broadcast_to_session(session_id, {
        "type": "arena_enemy_updated",
        "sessionId": session_id,
        "enemy": sse_doc
    })
    
    return doc

@router.delete("/{session_id}/arena/active-enemies/{enemy_id}")
async def remove_enemy_from_arena(session_id: str, enemy_id: str, db: AsyncIOMotorDatabase = Depends(get_database)):
    """Entfernt einen Gegner aus der aktiven Arena"""
    res = await db.arena_active_enemies.delete_one({'sessionId': session_id, 'id': enemy_id})
    if res.deleted_count == 0:
        raise HTTPException(status_code=404, detail='Aktiver Gegner nicht gefunden')
    
    # SSE Broadcast für Echtzeit-Sync
    await sse_service.broadcast_to_session(session_id, {
        "type": "arena_enemy_removed",
        "sessionId": session_id,
        "enemyId": enemy_id
    })
    
    return {"message": "Gegner aus Arena entfernt", "id": enemy_id}

# =============================
# Arena Combat Positions (Helden-Positionierung)
# =============================

@router.get("/{session_id}/arena/combat-positions")
async def get_combat_positions(session_id: str, db: AsyncIOMotorDatabase = Depends(get_database)):
    """Gibt alle Combat-Positionen für die Session zurück"""
    doc = await db.arena_combat_positions.find_one({"sessionId": session_id})
    if not doc:
        # Standardwert: leere Positionen
        return {"sessionId": session_id, "positions": {}, "updatedAt": datetime.now(timezone.utc).isoformat()}
    doc.pop('_id', None)
    return doc

@router.post("/{session_id}/arena/combat-positions/update")
async def update_combat_positions(session_id: str, payload: Dict[str, Any], db: AsyncIOMotorDatabase = Depends(get_database)):
    """Aktualisiert die Combat-Positionen (komplettes Positions-Objekt)"""
    now = datetime.now(timezone.utc)
    positions = payload.get('positions', {})
    
    await db.arena_combat_positions.update_one(
        {"sessionId": session_id},
        {"$set": {"sessionId": session_id, "positions": positions, "updatedAt": now}},
        upsert=True
    )
    
    # SSE Broadcast für Echtzeit-Sync
    await sse_service.broadcast_to_session(session_id, {
        "type": "arena_positions_updated",
        "sessionId": session_id,
        "positions": positions,
        "updatedAt": now.isoformat()
    })
    
    return {"sessionId": session_id, "positions": positions, "updatedAt": now.isoformat()}
