from pydantic import BaseModel, Field
from typing import List, Optional
from datetime import datetime, timezone
import uuid

class LogbookEntry(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    sessionId: str
    content: str
    authorName: str  # Ingame name of the author
    authorRole: str  # "dm" or "player"
    createdAt: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updatedAt: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class LogbookEntryCreate(BaseModel):
    content: str
    authorName: str
    authorRole: str
    clientTimestamp: Optional[str] = None  # ISO timestamp vom Client
    clientTimezone: Optional[str] = None   # Timezone vom Client

class LogbookEntryUpdate(BaseModel):
    content: str
    clientTimestamp: Optional[str] = None  # ISO timestamp vom Client
    clientTimezone: Optional[str] = None   # Timezone vom Client

class LogbookResponse(BaseModel):
    id: str
    sessionId: str
    content: str
    authorName: str
    authorRole: str
    createdAt: datetime
    updatedAt: datetime
    
    @classmethod
    def from_entry(cls, entry: LogbookEntry):
        return cls(
            id=entry.id,
            sessionId=entry.sessionId,
            content=entry.content,
            authorName=entry.authorName,
            authorRole=entry.authorRole,
            createdAt=entry.createdAt,
            updatedAt=entry.updatedAt
        )