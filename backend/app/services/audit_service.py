import logging
from sqlalchemy.orm import Session
from app.models.audit import AuditLog
from fastapi import Request

logger = logging.getLogger(__name__)

def log_event(db: Session, action: str, details: str, user_id = None, request: Request = None):
    try:
        ip = None
        if request:
            ip = request.client.host if request.client else None
            
        audit = AuditLog(
            user_id=user_id,
            action=action,
            details=details,
            ip_address=ip
        )
        db.add(audit)
        db.commit()
    except Exception as e:
        logger.error(f"Failed to save audit log: {e}")
        db.rollback()
