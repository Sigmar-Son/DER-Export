from fastapi import APIRouter, Request
from fastapi.responses import StreamingResponse
from services.sse_service import sse_service
import logging

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/sse", tags=["sse"])

@router.get("/session/{session_id}")
async def sse_stream(session_id: str, request: Request):
    """Server-Sent Events endpoint for real-time session updates"""
    return StreamingResponse(
        sse_service.add_connection(session_id, request),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache, no-store",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
            "Access-Control-Allow-Origin": "*",
        }
    )

@router.get("/sessions")
async def get_active_sessions():
    """Get information about active SSE sessions"""
    sessions = {}
    for session_id in sse_service.get_all_sessions():
        sessions[session_id] = {
            "connection_count": sse_service.get_session_connection_count(session_id)
        }
    return {"active_sessions": sessions, "total_sessions": len(sessions)}
