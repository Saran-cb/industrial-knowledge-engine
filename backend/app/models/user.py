import uuid
from datetime import datetime
from sqlalchemy import Column, String, DateTime
from typing import Optional
from pydantic import BaseModel, ConfigDict
from app.core.database import Base, GUID

class User(Base):
    __tablename__ = "users"

    id = Column(GUID, primary_key=True, default=uuid.uuid4)
    username = Column(String, unique=True, index=True, nullable=False)
    hashed_password = Column(String, nullable=False)
    full_name = Column(String, nullable=False)
    role = Column(String, default="Viewer", nullable=False)  # Admin, Engineer, Viewer
    created_at = Column(DateTime, default=datetime.utcnow)

class UserCreate(BaseModel):
    username: str
    password: str
    full_name: str
    role: str = "Viewer"

class UserUpdate(BaseModel):
    full_name: str
    role: Optional[str] = None

class UserResponse(BaseModel):
    id: uuid.UUID
    username: str
    full_name: str
    role: str
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)

class Token(BaseModel):
    access_token: str
    token_type: str
    user: UserResponse

class LoginRequest(BaseModel):
    username: str
    password: str
