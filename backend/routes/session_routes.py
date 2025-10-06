from fastapi import APIRouter, HTTPException, Depends, Response
from typing import List, Dict, Any, Optional
from motor.motor_asyncio import AsyncIOMotorDatabase
from models.session import SessionCreate, SessionResponse, SessionDetail, UserProfileCreate, UserProfile
from services.session_service import SessionService
import os
from motor.motor_asyncio import AsyncIOMotorClient
import logging
from datetime import datetime, timezone
import uuid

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

# =============================
# Session Export/Import (Backup/Restore)
# =============================

def _to_iso(value):
    if isinstance(value, datetime):
        # ensure timezone-aware ISO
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

@router.get("/{session_id}/export")
async def export_session(session_id: str, db: AsyncIOMotorDatabase = Depends(get_database)):
    """Exportiert alle Sitzungsdaten (ohne Würfelhistorie) als JSON-Download"""
    # Load session
    session_doc = await db.sessions.find_one({"id": session_id})
    if not session_doc:
        raise HTTPException(status_code=404, detail="Session nicht gefunden")

    # overlays
    overlays = await db.character_overlay.find({"sessionId": session_id}).to_list(length=None)
    # notes
    notes = await db.character_notes.find({"sessionId": session_id}).to_list(length=None)
    # logbook
    logbook = await db.logbook_entries.find({"sessionId": session_id}).to_list(length=None)
    # story
    story = await db.stories.find_one({"session_id": session_id})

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
    }

    # Build response with download headers
    filename = f"session-{session_id}-backup-{datetime.now(timezone.utc).strftime('%Y%m%d-%H%M%S')}.json"
    return Response(
        content=json_dumps(payload),
        media_type="application/json",
        headers={
            "Content-Disposition": f"attachment; filename={filename}",
            "Cache-Control": "no-cache",
        },
    )

# Lightweight JSON dumps without extra deps
import json

def json_dumps(data: Any) -> str:
    def default(o):
        if isinstance(o, datetime):
            if o.tzinfo is None:
                o = o.replace(tzinfo=timezone.utc)
            return o.isoformat()
        return str(o)
    return json.dumps(data, default=default, ensure_ascii=False)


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
    """Archive current data by moving them out of active session scope. Returns counts."""
    now = datetime.now(timezone.utc).isoformat()
    archived_session_id = f"{session_id}::archived::{batch_id}"
    counts = {"overlays": 0, "notes": 0, "logbookEntries": 0, "story": 0, "session": 0}

    # overlays
    res = await db.character_overlay.update_many({"sessionId": session_id}, {"$set": {"sessionId": archived_session_id, "archived": True, "archivedBatchId": batch_id, "archivedAt": now}})
    counts["overlays"] = res.modified_count

    # notes
    res = await db.character_notes.update_many({"sessionId": session_id}, {"$set": {"sessionId": archived_session_id, "archived": True, "archivedBatchId": batch_id, "archivedAt": now}})
    counts["notes"] = res.modified_count

    # logbook
    res = await db.logbook_entries.update_many({"sessionId": session_id}, {"$set": {"sessionId": archived_session_id, "archived": True, "archivedBatchId": batch_id, "archivedAt": now}})
    counts["logbookEntries"] = res.modified_count

    # story (single doc)
    story_doc = await db.stories.find_one({"session_id": session_id})
    if story_doc:
        await db.stories.update_one({"session_id": session_id}, {"$set": {"session_id": archived_session_id, "archived": True, "archivedBatchId": batch_id, "archivedAt": now}})
        counts["story"] = 1

    # session archive copy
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
    """Restore archived docs back to active session scope for given batch."""
    archived_session_id = f"{session_id}::archived::{batch_id}"
    counts = {"overlays": 0, "notes": 0, "logbookEntries": 0, "story": 0, "session": 0}

    res = await db.character_overlay.update_many({"sessionId": archived_session_id, "archivedBatchId": batch_id}, {"$set": {"sessionId": session_id}, "$unset": {"archived": "", "archivedBatchId": "", "archivedAt": ""}})
    counts["overlays"] = res.modified_count

    res = await db.character_notes.update_many({"sessionId": archived_session_id, "archivedBatchId": batch_id}, {"$set": {"sessionId": session_id}, "$unset": {"archived": "", "archivedBatchId": "", "archivedAt": ""}})
    counts["notes"] = res.modified_count

    res = await db.logbook_entries.update_many({"sessionId": archived_session_id, "archivedBatchId": batch_id}, {"$set": {"sessionId": session_id}, "$unset": {"archived": "", "archivedBatchId": "", "archivedAt": ""}})
    counts["logbookEntries"] = res.modified_count

    story_doc = await db.stories.find_one({"session_id": archived_session_id, "archivedBatchId": batch_id})
    if story_doc:
        await db.stories.update_one({"session_id": archived_session_id, "archivedBatchId": batch_id}, {"$set": {"session_id": session_id}, "$unset": {"archived": "", "archivedBatchId": "", "archivedAt": ""}})
        counts["story"] = 1

    # restore session from archive copy
    arch = await db.session_archives.find_one({"id": session_id, "archivedBatchId": batch_id})
    if arch:
        arch.pop('_id', None)
        # Do not overwrite id; ensure it matches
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
    counts = {"overlays": 0, "notes": 0, "logbookEntries": 0, "story": 0}
    res = await db.character_overlay.delete_many({"importBatchId": batch_id})
    counts["overlays"] = res.deleted_count
    res = await db.character_notes.delete_many({"importBatchId": batch_id})
    counts["notes"] = res.deleted_count
    res = await db.logbook_entries.delete_many({"importBatchId": batch_id})
    counts["logbookEntries"] = res.deleted_count
    res = await db.stories.delete_many({"importBatchId": batch_id})
    counts["story"] = res.deleted_count
    return counts

@router.post("/{session_id}/import")
async def import_session(session_id: str, payload: Dict[str, Any], mode: str = "replace", db: AsyncIOMotorDatabase = Depends(get_database)):
    """Importiert Sitzungsdaten in eine Ziel-Session. Standard: Replace mit Sicherungs-Archivierung und Rollback."""
    if mode not in ("replace", "merge"):
        raise HTTPException(status_code=400, detail="Ungültiger Modus. Erlaubt: replace, merge")

    meta = payload.get("meta", {})
    version = meta.get("version")
    if version != 1:
        raise HTTPException(status_code=400, detail="Unsupported export version")

    batch_id = str(uuid.uuid4())
    now = datetime.now(timezone.utc)

    # record import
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
        # else: merge does not archive

        # Update session meta (partyName, dmName, password, profiles)
        session_data = payload.get("session") or {}
        # ensure session exists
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

        # overlays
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

        # notes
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

        # logbook entries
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

        # story (single doc)
        story = payload.get("story")
        if story:
            doc = dict(story)
            doc.pop('_id', None)
            doc['session_id'] = session_id
            doc['created_at'] = _parse_datetime(doc.get('created_at')) or now
            doc['updated_at'] = _parse_datetime(doc.get('updated_at')) or now
            doc['importBatchId'] = batch_id
            await db.stories.insert_one(doc)

        # success
        await db.session_imports.update_one({"sessionId": session_id, "batchId": batch_id}, {"$set": {"status": "completed", "finishedAt": datetime.now(timezone.utc)}})

        return {
            "message": "Import erfolgreich",
            "batchId": batch_id,
            "counts": {
                "overlays": len(overlays),
                "notes": len(notes),
                "logbookEntries": len(entries),
                "story": 1 if story else 0,
            }
        }

    except Exception as e:
        logger.error(f"Import failed for session {session_id}: {e}")
        # rollback
        await _delete_imported(db, batch_id)
        await _restore_archived(session_id, db, batch_id)
        await db.session_imports.update_one({"sessionId": session_id, "batchId": batch_id}, {"$set": {"status": "failed", "failedAt": datetime.now(timezone.utc), "error": str(e)}})
        raise HTTPException(status_code=500, detail=f"Import fehlgeschlagen und zurückgerollt: {e}")

@router.post("/{session_id}/import/undo")
async def undo_last_import(session_id: str, db: AsyncIOMotorDatabase = Depends(get_database)):
    """Macht den letzten erfolgreichen Import rückgängig (löscht neue und stellt archivierte Daten wieder her)."""
    last = await db.session_imports.find({"sessionId": session_id, "status": "completed"}).sort("finishedAt", -1).to_list(length=1)
    if not last:
        raise HTTPException(status_code=404, detail="Kein abgeschlossener Import gefunden")
    imp = last[0]
    batch_id = imp["batchId"]

    # delete imported docs and restore archived
    del_counts = await _delete_imported(db, batch_id)
    res_counts = await _restore_archived(session_id, db, batch_id)

    await db.session_imports.update_one({"sessionId": session_id, "batchId": batch_id}, {"$set": {"status": "undone", "undoneAt": datetime.now(timezone.utc)}})

    return {
        "message": "Letzter Import rückgängig gemacht",
        "batchId": batch_id,
        "deleted": del_counts,
        "restored": res_counts,
    }