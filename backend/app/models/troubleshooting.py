import uuid
from datetime import datetime
from typing import Optional, List, Any
from sqlalchemy import Column, String, DateTime, ForeignKey, Text, JSON
from pydantic import BaseModel, ConfigDict
from app.core.database import Base, GUID, EmbeddingType
from app.core.config import settings

class TroubleshootingRecord(Base):
    __tablename__ = "troubleshooting_records"

    id = Column(GUID, primary_key=True, default=uuid.uuid4)
    project_id = Column(GUID, ForeignKey("projects.id"), nullable=False)
    title = Column(String, nullable=False)
    description = Column(Text, nullable=False)
    root_cause = Column(Text, nullable=False)
    resolution = Column(Text, nullable=False)
    equipment_name = Column(String, nullable=False)
    category = Column(String, nullable=False)
    severity = Column(String, nullable=False)  # Low, Medium, High, Critical
    attachments = Column(JSON, default=list, nullable=False)  # List of dicts: {"name": ..., "url": ...}
    
    created_by = Column(GUID, ForeignKey("users.id"), nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_by = Column(GUID, ForeignKey("users.id"), nullable=False)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

class TroubleshootingEmbedding(Base):
    __tablename__ = "troubleshooting_embeddings"

    id = Column(GUID, primary_key=True, default=uuid.uuid4)
    troubleshooting_id = Column(GUID, ForeignKey("troubleshooting_records.id", ondelete="CASCADE"), nullable=False)
    content = Column(Text, nullable=False)
    embedding = Column(EmbeddingType, nullable=False)

# Schemas
class TroubleshootingCreate(BaseModel):
    title: str
    description: str
    root_cause: str
    resolution: str
    equipment_name: str
    category: str
    severity: str
    attachments: Optional[List[dict]] = []

class TroubleshootingUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    root_cause: Optional[str] = None
    resolution: Optional[str] = None
    equipment_name: Optional[str] = None
    category: Optional[str] = None
    severity: Optional[str] = None
    attachments: Optional[List[dict]] = None

class TroubleshootingResponse(BaseModel):
    id: uuid.UUID
    project_id: uuid.UUID
    title: str
    description: str
    root_cause: str
    resolution: str
    equipment_name: str
    category: str
    severity: str
    attachments: List[Any]
    created_by: uuid.UUID
    created_at: datetime
    updated_by: uuid.UUID
    updated_at: datetime
    creator_name: Optional[str] = None
    modifier_name: Optional[str] = None

    model_config = ConfigDict(from_attributes=True)
