from pydantic import BaseModel, Field
from typing import Optional, List
from datetime import datetime
import uuid

class WikiPage(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    file_path: str
    order: int
    created_at: datetime = Field(default_factory=datetime.utcnow)

class WikiDocument(BaseModel):
    id: str
    title: str
    pages: List[WikiPage] = []
    file_type: str = 'image_gallery'
    created_at: datetime

class WikiDocumentResponse(BaseModel):
    id: str
    title: str
    pages: List[WikiPage]
    file_type: str
    created_at: datetime

class WikiTopic(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    title: str
    order: int = 0
    created_at: datetime = Field(default_factory=datetime.utcnow)

class WikiArticle(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    topic_id: str
    title: str
    content: str
    order: int = 0
    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: datetime = Field(default_factory=datetime.utcnow)
