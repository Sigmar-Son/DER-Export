from pydantic import BaseModel
from typing import Optional
from datetime import datetime

class WikiDocument(BaseModel):
    id: str
    title: str
    file_path: str
    file_type: str  # 'pdf' 
    created_at: datetime

class WikiDocumentResponse(BaseModel):
    id: str
    title: str
    file_type: str
    created_at: datetime