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
        # Dictionary to store active connections per session
        # Format: {session_id: {connection_id: queue}}
        self.connections: Dict[str, Dict[str, asyncio.Queue]] = {}
    
    async def add_connection(self, session_id: str, request: Request):
        """Add a new SSE connection for a session"""
        connection_id = str(uuid.uuid4())
        
        if session_id not in self.connections:
            self.connections[session_id] = {}
        
        # Create a queue for this connection
        queue = asyncio.Queue()
        self.connections[session_id][connection_id] = queue
        
        logger.info(f"New SSE connection: {connection_id} for session: {session_id}")
        
        # Send initial connection message
        await self.broadcast_to_session(session_id, {
            "type": "connection",
            "message": "Connected to real-time updates",
            "connection_id": connection_id
        })
        
        # Send user_joined event to trigger badge updates for all users
        await self.broadcast_to_session(session_id, {
            "type": "user_joined",
            "message": "User joined session - update active users display",
            "session_id": session_id
        })
        
        try:
            # Keep the connection alive and send events
            async for event in self._event_stream(queue, connection_id):
                yield event
        except asyncio.CancelledError:
            logger.info(f"SSE connection cancelled: {connection_id}")
        finally:
            # Clean up connection
            await self._remove_connection(session_id, connection_id)
    
    async def _event_stream(self, queue: asyncio.Queue, connection_id: str):
        """Generate SSE events from the queue"""
        try:
            while True:
                try:
                    # Wait for new events with timeout
                    event_data = await asyncio.wait_for(queue.get(), timeout=30.0)
                    
                    # Format as SSE event
                    event_str = f"data: {json.dumps(event_data)}\n\n"
                    yield event_str
                    
                except asyncio.TimeoutError:
                    # Send keep-alive ping
                    yield "data: {\"type\": \"ping\"}\n\n"
                    
        except Exception as e:
            logger.error(f"Error in SSE stream {connection_id}: {e}")
            yield f"data: {{\"type\": \"error\", \"message\": \"Stream error: {str(e)}\"}}\n\n"
    
    async def _remove_connection(self, session_id: str, connection_id: str):
        """Remove a connection from the session"""
        try:
            if session_id in self.connections and connection_id in self.connections[session_id]:
                del self.connections[session_id][connection_id]
                logger.info(f"SSE connection removed: {connection_id}")
                
                # Remove session if no more connections
                if not self.connections[session_id]:
                    del self.connections[session_id]
                    logger.info(f"Session SSE cleanup: {session_id}")
                    
        except Exception as e:
            logger.error(f"Error removing SSE connection {connection_id}: {e}")
    
    async def broadcast_to_session(self, session_id: str, event_data: dict):
        """Broadcast an event to all connections in a session"""
        if session_id not in self.connections:
            logger.warning(f"No SSE connections for session: {session_id}")
            return
        
        logger.info(f"Broadcasting to session {session_id}: {event_data.get('type', 'unknown')}")
        
        # Send to all connections in the session
        dead_connections = []
        for connection_id, queue in self.connections[session_id].items():
            try:
                await queue.put(event_data)
            except Exception as e:
                logger.error(f"Failed to send to connection {connection_id}: {e}")
                dead_connections.append(connection_id)
        
        # Clean up dead connections
        for connection_id in dead_connections:
            await self._remove_connection(session_id, connection_id)
    
    def get_session_connection_count(self, session_id: str) -> int:
        """Get the number of active connections for a session"""
        return len(self.connections.get(session_id, {}))
    
    def get_all_sessions(self) -> Set[str]:
        """Get all active session IDs"""
        return set(self.connections.keys())

# Global SSE service instance
sse_service = SSEService()