import uuid
from datetime import datetime
from typing import Optional
from sqlalchemy import Column, String, DateTime, ForeignKey
from pydantic import BaseModel, ConfigDict
from app.core.database import Base, GUID

class AuditLog(Base):
    __tablename__ = "audit_logs"

    id = Column(GUID, primary_key=True, default=uuid.uuid4)
    user_id = Column(GUID, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    action = Column(String, nullable=False)  # LOGIN, LOGOUT, CREATE_PROJECT, UPLOAD_DOCUMENT, etc.
    details = Column(String, nullable=False)
    timestamp = Column(DateTime, default=datetime.utcnow, nullable=False)
    ip_address = Column(String, nullable=True)

class AuditLogResponse(BaseModel):
    id: uuid.UUID
    user_id: Optional[uuid.UUID]
    username: Optional[str] = None
    action: str
    details: str
    timestamp: datetime
    ip_address: Optional[str]

    model_config = ConfigDict(from_attributes=True)
