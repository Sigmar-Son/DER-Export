from pydantic import BaseModel
from typing import List, Optional
from datetime import datetime

class StoryPage(BaseModel):
    id: str
    title: str
    content: str
    page_number: int
    created_at: datetime
    updated_at: datetime

class Story(BaseModel):
    id: str
    session_id: str
    dm_name: str
    pages: List[StoryPage]
    created_at: datetime
    updated_at: datetime

class StoryPageCreate(BaseModel):
    title: str
    content: str = ""

class StoryPageUpdate(BaseModel):
    title: Optional[str] = None
    content: Optional[str] = None

class StoryResponse(BaseModel):
    id: str
    session_id: str
    dm_name: str
    pages: List[StoryPage]
    created_at: datetime
    updated_at: datetime