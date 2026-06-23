import uuid
from datetime import datetime
from typing import Optional
from sqlalchemy import Column, String, DateTime, ForeignKey, Text
from pydantic import BaseModel, ConfigDict
from app.core.database import Base, GUID, EmbeddingType

class Note(Base):
    __tablename__ = "notes"

    id = Column(GUID, primary_key=True, default=uuid.uuid4)
    project_id = Column(GUID, ForeignKey("projects.id"), nullable=False)
    title = Column(String, nullable=False)
    content = Column(Text, nullable=False)
    created_by = Column(GUID, ForeignKey("users.id"), nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

class NoteEmbedding(Base):
    __tablename__ = "note_embeddings"

    id = Column(GUID, primary_key=True, default=uuid.uuid4)
    note_id = Column(GUID, ForeignKey("notes.id", ondelete="CASCADE"), nullable=False)
    content = Column(Text, nullable=False)
    embedding = Column(EmbeddingType, nullable=False)

# Schemas
class NoteCreate(BaseModel):
    title: str
    content: str

class NoteUpdate(BaseModel):
    title: Optional[str] = None
    content: Optional[str] = None

class NoteResponse(BaseModel):
    id: uuid.UUID
    project_id: uuid.UUID
    title: str
    content: str
    created_by: uuid.UUID
    created_at: datetime
    updated_at: datetime
    creator_name: Optional[str] = None

    model_config = ConfigDict(from_attributes=True)
