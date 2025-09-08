from pydantic import BaseModel, Field
from typing import List, Optional, Dict, Any
from datetime import datetime
import uuid

class CharacterSheetData(BaseModel):
    # Grunddaten
    name: Optional[str] = ""
    culture: Optional[str] = ""
    calling: Optional[str] = ""  # Berufung
    fellowship: Optional[str] = ""  # Gefährtenschaft
    
    # Fertigkeiten
    awe: Optional[int] = 0  # Einschüchtern
    athletics: Optional[int] = 0  # Athletik
    awareness: Optional[int] = 0  # Aufmerksamkeit
    hunting: Optional[int] = 0  # Jagen
    song: Optional[int] = 0  # Gesang
    craft: Optional[int] = 0  # Handwerk
    enhearten: Optional[int] = 0  # Ermutigen
    travel: Optional[int] = 0  # Reisen
    insight: Optional[int] = 0  # Intuition
    healing: Optional[int] = 0  # Heilen
    courtesy: Optional[int] = 0  # Höflichkeit
    battle: Optional[int] = 0  # Kampf
    persuade: Optional[int] = 0  # Überreden
    stealth: Optional[int] = 0  # Schleichen
    scan: Optional[int] = 0  # Durchsuchen
    explore: Optional[int] = 0  # Erkunden
    riddle: Optional[int] = 0  # Rätsel
    lore: Optional[int] = 0  # Wissen
    
    # Verstand Attribute
    strength: Optional[int] = 0  # Stärke
    heart: Optional[int] = 0  # Herz
    wits: Optional[int] = 0  # Verstand
    
    # Kampf
    endurance: Optional[int] = 0  # Ausdauer
    hate: Optional[int] = 0  # Hass
    parry: Optional[int] = 0  # Parade
    armour: Optional[int] = 0  # Rüstung
    shield: Optional[int] = 0  # Schild
    
    # Zustände
    exhausted: Optional[bool] = False  # Erschöpft
    miserable: Optional[bool] = False  # Verzweifelt
    wounded: Optional[bool] = False  # Verwundet
    poisoned: Optional[bool] = False  # Vergiftet
    
    # Vorteile
    advantages: Optional[List[str]] = Field(default_factory=list)
    
    # Ausrüstung
    equipment: Optional[List[str]] = Field(default_factory=list)
    
    # Belohnungen
    rewards: Optional[List[str]] = Field(default_factory=list)
    
    # Notizen (frei text)
    notes: Optional[str] = ""
    
    # PDF Form Data (for interactive PDF forms)
    pdfFormData: Optional[Dict[str, Any]] = Field(default_factory=dict)
    fontSize: Optional[float] = 1.0
    lastUpdated: Optional[str] = ""

class CharacterSheet(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    sessionId: str
    playerId: str  # User profile ID
    playerName: str  # Ingame name for easy identification
    data: CharacterSheetData
    customPages: Optional[List[Dict[str, Any]]] = Field(default_factory=list)  # For additional pages
    createdAt: datetime = Field(default_factory=datetime.utcnow)
    updatedAt: datetime = Field(default_factory=datetime.utcnow)

class CharacterSheetCreate(BaseModel):
    data: CharacterSheetData
    customPages: Optional[List[Dict[str, Any]]] = Field(default_factory=list)

class CharacterSheetUpdate(BaseModel):
    data: Optional[CharacterSheetData] = None
    customPages: Optional[List[Dict[str, Any]]] = None

class CustomPage(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    title: str
    content: str
    pageType: str = "parchment"  # "parchment" for pergament style
    createdAt: datetime = Field(default_factory=datetime.utcnow)
    updatedAt: datetime = Field(default_factory=datetime.utcnow)

class CharacterSheetResponse(BaseModel):
    id: str
    sessionId: str
    playerId: str
    playerName: str
    data: CharacterSheetData
    customPages: List[Dict[str, Any]]
    createdAt: datetime
    updatedAt: datetime
    
    @classmethod
    def from_character_sheet(cls, sheet: CharacterSheet):
        return cls(
            id=sheet.id,
            sessionId=sheet.sessionId,
            playerId=sheet.playerId,
            playerName=sheet.playerName,
            data=sheet.data,
            customPages=sheet.customPages,
            createdAt=sheet.createdAt,
            updatedAt=sheet.updatedAt
        )