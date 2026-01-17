from pydantic import BaseModel
from typing import List, Optional
from datetime import datetime

class StoryPage(BaseModel):
    id: str
    title: str
    content: str
    pageNumber: int
    createdAt: datetime
    updatedAt: datetime

class Story(BaseModel):
    id: str
    sessionId: str
    dmName: str
    pages: List[StoryPage]
    createdAt: datetime
    updatedAt: datetime

class StoryPageCreate(BaseModel):
    title: str
    content: str = ""

class StoryPageUpdate(BaseModel):
    title: Optional[str] = None
    content: Optional[str] = None

class StoryResponse(BaseModel):
    id: str
    sessionId: str
    dmName: str
    pages: List[StoryPage]
    createdAt: datetime
    updatedAt: datetime