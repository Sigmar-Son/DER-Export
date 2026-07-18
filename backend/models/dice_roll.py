from pydantic import BaseModel, Field
from typing import List, Optional
from datetime import datetime
import uuid

class DiceRollConfig(BaseModel):
    numD6: int = Field(ge=0, le=12)
    isPreferred: bool = False
    isDisadvantaged: bool = False
    isDesperate: bool = False
    isExhausted: bool = False

class DiceRollRequest(BaseModel):
    numD6: int = Field(ge=0, le=12)
    isPreferred: bool = False
    isDisadvantaged: bool = False
    isDesperate: bool = False
    isExhausted: bool = False
    isSecretRoll: bool = False
    rolledBy: Optional[str] = None

class DiceRollResult(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    w12Rolls: List[int]
    w12Final: int
    w12Ignored: Optional[List[int]] = None
    d6Rolls: List[int]
    d6Final: List[int]
    d6Ignored: Optional[List[int]] = None
    qualityLevel: int
    total: int
    isCritical: bool
    isSecretRoll: bool = False
    isFreeRoll: bool = False
    freeD12Count: int = 0
    rolledBy: Optional[str] = None
    timestamp: datetime = Field(default_factory=datetime.utcnow)
    config: DiceRollConfig