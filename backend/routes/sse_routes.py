from fastapi import APIRouter, Request
from fastapi.responses import StreamingResponse
from services.sse_service import sse_service
import logging

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/sse", tags=["sse"])

@router.get("/session/{session_id}")
async def sse_stream(session_id: str, request: Request):
    """
    Server-Sent Events endpoint for real-time dice roll updates
    """
    logger.info(f"New SSE request for session: {session_id}")
    
    # Set appropriate headers for SSE
    headers = {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        "Connection": "keep-alive",
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Headers": "Cache-Control"
    }
    
    return StreamingResponse(
        sse_service.add_connection(session_id, request),
        media_type="text/event-stream",
        headers=headers
    )

@router.get("/sessions")
async def get_active_sessions():
    """Get information about active SSE sessions"""
    sessions = {}
    for session_id in sse_service.get_all_sessions():
        sessions[session_id] = {
            "connection_count": sse_service.get_session_connection_count(session_id)
        }
    
    return {
        "active_sessions": sessions,
        "total_sessions": len(sessions)
    }