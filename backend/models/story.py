from pydantic import BaseModel, Field
from typing import List, Optional
from datetime import datetime

class StoryPage(BaseModel):
    id: str
    title: str
    content: str
    pageNumber: int = Field(alias="page_number")
    createdAt: datetime = Field(alias="created_at")
    updatedAt: datetime = Field(alias="updated_at")
    
    class Config:
        populate_by_name = True
        by_alias = False

class Story(BaseModel):
    id: str
    sessionId: str = Field(alias="session_id")
    dmName: str = Field(alias="dm_name")
    pages: List[StoryPage]
    createdAt: datetime = Field(alias="created_at")
    updatedAt: datetime = Field(alias="updated_at")
    
    class Config:
        populate_by_name = True
        by_alias = False

class StoryPageCreate(BaseModel):
    title: str
    content: str = ""

class StoryPageUpdate(BaseModel):
    title: Optional[str] = None
    content: Optional[str] = None

class StoryResponse(BaseModel):
    id: str
    sessionId: str = Field(alias="session_id")
    dmName: str = Field(alias="dm_name")
    pages: List[StoryPage]
    createdAt: datetime = Field(alias="created_at")
    updatedAt: datetime = Field(alias="updated_at")
    
    class Config:
        populate_by_name = True
        by_alias = False