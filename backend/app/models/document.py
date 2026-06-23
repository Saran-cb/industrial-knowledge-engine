import uuid
from datetime import datetime
from typing import Optional, List
from sqlalchemy import Column, String, DateTime, ForeignKey, Integer, Text
from pydantic import BaseModel, ConfigDict
from app.core.database import Base, GUID, EmbeddingType
from app.core.config import settings

class Document(Base):
    __tablename__ = "documents"

    id = Column(GUID, primary_key=True, default=uuid.uuid4)
    project_id = Column(GUID, ForeignKey("projects.id"), nullable=False)
    title = Column(String, nullable=False)
    category = Column(String, nullable=False)  # SOP, Drawing, Manual, Report, Meeting Notes, etc.
    latest_version = Column(Integer, default=1, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)
    created_by = Column(GUID, ForeignKey("users.id"), nullable=False)

class DocumentVersion(Base):
    __tablename__ = "document_versions"

    id = Column(GUID, primary_key=True, default=uuid.uuid4)
    document_id = Column(GUID, ForeignKey("documents.id", ondelete="CASCADE"), nullable=False)
    version_number = Column(Integer, nullable=False)
    file_name = Column(String, nullable=False)
    file_path = Column(String, nullable=False)
    file_size = Column(Integer, nullable=False)
    uploaded_at = Column(DateTime, default=datetime.utcnow)
    uploaded_by = Column(GUID, ForeignKey("users.id"), nullable=False)

class DocumentChunk(Base):
    __tablename__ = "document_chunks"

    id = Column(GUID, primary_key=True, default=uuid.uuid4)
    document_version_id = Column(GUID, ForeignKey("document_versions.id", ondelete="CASCADE"), nullable=False)
    chunk_index = Column(Integer, nullable=False)
    content = Column(Text, nullable=False)
    embedding = Column(EmbeddingType, nullable=False)

# Schemas
class DocumentVersionResponse(BaseModel):
    id: uuid.UUID
    document_id: uuid.UUID
    version_number: int
    file_name: str
    file_size: int
    uploaded_at: datetime
    uploaded_by: uuid.UUID
    uploader_name: Optional[str] = None

    model_config = ConfigDict(from_attributes=True)

class DocumentResponse(BaseModel):
    id: uuid.UUID
    project_id: uuid.UUID
    title: str
    category: str
    latest_version: int
    created_at: datetime
    created_by: uuid.UUID
    creator_name: Optional[str] = None
    versions: List[DocumentVersionResponse] = []

    model_config = ConfigDict(from_attributes=True)

class DocumentCreate(BaseModel):
    title: str
    category: str
