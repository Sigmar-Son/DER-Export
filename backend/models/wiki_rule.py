from pydantic import BaseModel
from typing import Optional
from datetime import datetime
import uuid

class WikiRule(BaseModel):
    id: str = None
    title: str
    image_path: str
    order_index: int = 0
    created_at: datetime = None
    
    def __init__(self, **data):
        if not data.get('id'):
            data['id'] = str(uuid.uuid4())
        if not data.get('created_at'):
            data['created_at'] = datetime.utcnow()
        super().__init__(**data)

class WikiRuleCreate(BaseModel):
    title: str
    
class WikiRuleList(BaseModel):
    rules: list[WikiRule]
    total: int