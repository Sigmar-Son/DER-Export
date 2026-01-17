from pydantic import BaseModel, Field
from typing import List, Optional
from datetime import datetime

class StoryPage(BaseModel):
    id: str
    title: str
    content: str
    page_number: int = Field(alias="page_number")
    created_at: datetime = Field(alias="created_at")
    updated_at: datetime = Field(alias="updated_at")
    
    class Config:
        populate_by_name = True

class Story(BaseModel):
    id: str
    sessionId: str = Field(alias="session_id")
    dm_name: str
    pages: List[StoryPage]
    created_at: datetime = Field(alias="created_at")
    updated_at: datetime = Field(alias="updated_at")
    
    class Config:
        populate_by_name = True

class StoryPageCreate(BaseModel):
    title: str
    content: str = ""

class StoryPageUpdate(BaseModel):
    title: Optional[str] = None
    content: Optional[str] = None

class StoryResponse(BaseModel):
    id: str
    sessionId: str = Field(alias="session_id")
    dm_name: str
    pages: List[StoryPage]
    created_at: datetime = Field(alias="created_at")
    updated_at: datetime = Field(alias="updated_at")
    
    class Config:
        populate_by_name = True