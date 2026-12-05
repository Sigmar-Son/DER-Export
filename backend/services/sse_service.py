import asyncio
import json
from typing import Dict, Set
from fastapi import Request
from fastapi.responses import StreamingResponse
import uuid
import logging

logger = logging.getLogger(__name__)

class SSEService:
    def __init__(self):
        self.connections: Dict[str, Dict[str, asyncio.Queue]] = {}
    
    async def add_connection(self, session_id: str, request: Request):
        """Add a new SSE connection for a session"""
        connection_id = str(uuid.uuid4())
        
        if session_id not in self.connections:
            self.connections[session_id] = {}
        
        queue = asyncio.Queue(maxsize=50)
        self.connections[session_id][connection_id] = queue
        
        logger.info(f"SSE connect: {connection_id[:8]} session={session_id[:8]} (total={len(self.connections[session_id])})")
        
        # Yield an initial event immediately so proxies flush headers
        yield f"data: {{\"type\":\"connected\",\"connectionId\":\"{connection_id}\"}}\n\n"
        
        try:
            async for event in self._event_stream(queue, connection_id, request):
                yield event
        except asyncio.CancelledError:
            pass
        finally:
            self._remove_connection_sync(session_id, connection_id)
            # Notify remaining clients that someone left
            asyncio.ensure_future(self._broadcast_safe(session_id, {
                "type": "user_joined",
                "message": "User list changed",
                "session_id": session_id
            }))
    
    async def _event_stream(self, queue: asyncio.Queue, connection_id: str, request: Request):
        """Generate SSE events from the queue with disconnect detection"""
        try:
            while True:
                # Check if client is still connected (works behind reverse proxies)
                if await request.is_disconnected():
                    logger.info(f"SSE client disconnected: {connection_id[:8]}")
                    return
                
                try:
                    event_data = await asyncio.wait_for(queue.get(), timeout=15.0)
                    yield f"data: {json.dumps(event_data)}\n\n"
                except asyncio.TimeoutError:
                    yield "data: {\"type\":\"ping\"}\n\n"
                    
        except Exception as e:
            logger.error(f"SSE stream error {connection_id[:8]}: {e}")
    
    def _remove_connection_sync(self, session_id: str, connection_id: str):
        """Remove connection synchronously (for use in finally blocks)"""
        try:
            if session_id in self.connections and connection_id in self.connections[session_id]:
                del self.connections[session_id][connection_id]
                logger.info(f"SSE removed: {connection_id[:8]} (remaining={len(self.connections.get(session_id, {}))})")
                if not self.connections.get(session_id):
                    self.connections.pop(session_id, None)
        except Exception as e:
            logger.error(f"SSE cleanup error: {e}")

    async def _broadcast_safe(self, session_id: str, event_data: dict):
        """Broadcast that doesn't raise if session has no connections"""
        try:
            await self.broadcast_to_session(session_id, event_data)
        except Exception:
            pass
    
    async def broadcast_to_session(self, session_id: str, event_data: dict):
        """Broadcast an event to all connections in a session"""
        conns = self.connections.get(session_id)
        if not conns:
            return
        
        dead = []
        for cid, queue in conns.items():
            try:
                if queue.full():
                    # Drop oldest event to make room (slow client)
                    try:
                        queue.get_nowait()
                    except asyncio.QueueEmpty:
                        pass
                queue.put_nowait(event_data)
            except Exception:
                dead.append(cid)
        
        for cid in dead:
            self._remove_connection_sync(session_id, cid)
    
    def get_session_connection_count(self, session_id: str) -> int:
        return len(self.connections.get(session_id, {}))
    
    def get_all_sessions(self) -> Set[str]:
        return set(self.connections.keys())

# Global SSE service instance
sse_service = SSEService()
