from pydantic import BaseModel, Field
from typing import List, Optional, Literal
from datetime import datetime
import uuid

class UserProfile(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    role: Literal["dm", "player"]
    ingameName: str
    realName: Optional[str] = None  # Optional für DM, Required für Player
    culture: Optional[str] = None   # Nur für Player
    gender: Optional[str] = None    # Nur für Player  
    # Removed characterSheetPath - using universal background with user-specific overlay only
    createdAt: datetime = Field(default_factory=datetime.utcnow)

class UserProfileCreate(BaseModel):
    role: Literal["dm", "player"]
    ingameName: str
    realName: Optional[str] = None
    culture: Optional[str] = None
    gender: Optional[str] = None

class Session(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    partyName: str
    dmName: str  # Name des Dungeon Masters
    password: str
    profiles: List[UserProfile] = Field(default_factory=list)
    createdAt: datetime = Field(default_factory=datetime.utcnow)
    
    def get_dm_profile(self) -> Optional[UserProfile]:
        """Gibt das DM-Profil zurück"""
        for profile in self.profiles:
            if profile.role == "dm":
                return profile
        return None
    
    def get_player_profiles(self) -> List[UserProfile]:
        """Gibt alle Spieler-Profile zurück"""
        return [profile for profile in self.profiles if profile.role == "player"]
    
    def get_profile_by_id(self, profile_id: str) -> Optional[UserProfile]:
        """Findet ein Profil anhand der ID"""
        for profile in self.profiles:
            if profile.id == profile_id:
                return profile
        return None

class SessionCreate(BaseModel):
    partyName: str
    dmName: str
    password: str

class SessionResponse(BaseModel):
    id: str
    partyName: str
    dmName: str
    hasPassword: bool
    profileCount: int
    playersCount: int
    createdAt: datetime
    
    @classmethod
    def from_session(cls, session: Session):
        return cls(
            id=session.id,
            partyName=session.partyName,
            dmName=session.dmName,
            hasPassword=bool(session.password),
            profileCount=len(session.profiles),
            playersCount=len(session.get_player_profiles()),
            createdAt=session.createdAt
        )

class SessionDetail(BaseModel):
    id: str
    partyName: str
    dmName: str
    password: str
    profiles: List[UserProfile]
    createdAt: datetime
    onlineUsers: List[str] = Field(default_factory=list)  # List of profile IDs currently online
    
    @classmethod  
    def from_session(cls, session: Session, online_users: List[str] = None):
        return cls(
            id=session.id,
            partyName=session.partyName,
            dmName=session.dmName,
            password=session.password,
            profiles=session.profiles,
            createdAt=session.createdAt,
            onlineUsers=online_users or []
        )