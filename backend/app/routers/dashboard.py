from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy import func, desc
from sqlalchemy.orm import Session
from typing import Dict, Any, List
import uuid
from app.core.database import get_db
from app.core.security import get_current_user, RoleChecker
from app.models.project import Project
from app.models.document import Document, DocumentVersion
from app.models.troubleshooting import TroubleshootingRecord
from app.models.user import User
from app.models.audit import AuditLog, AuditLogResponse

router = APIRouter(prefix="/dashboard", tags=["Dashboard"])

@router.get("/metrics")
def get_dashboard_metrics(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    """
    Returns high level counts and metrics for the dashboard.
    """
    total_projects = db.query(func.count(Project.id)).filter(Project.is_archived == False).scalar() or 0
    total_documents = db.query(func.count(Document.id)).scalar() or 0
    total_issues = db.query(func.count(TroubleshootingRecord.id)).scalar() or 0
    total_users = db.query(func.count(User.id)).scalar() or 0
    
    # Recently uploaded files (across all projects)
    recent_versions = db.query(DocumentVersion).order_by(desc(DocumentVersion.uploaded_at)).limit(5).all()
    recent_files = []
    for rv in recent_versions:
        doc = db.query(Document).filter(Document.id == rv.document_id).first()
        proj = db.query(Project).filter(Project.id == doc.project_id).first() if doc else None
        uploader = db.query(User).filter(User.id == rv.uploaded_by).first()
        recent_files.append({
            "id": rv.id,
            "document_id": rv.document_id,
            "title": doc.title if doc else "Unknown",
            "file_name": rv.file_name,
            "version": rv.version_number,
            "uploaded_at": rv.uploaded_at,
            "uploader": uploader.full_name if uploader else "System",
            "project_name": proj.name if proj else "Unknown"
        })
        
    # Recently resolved issues
    recent_trouble = db.query(TroubleshootingRecord).order_by(desc(TroubleshootingRecord.created_at)).limit(5).all()
    recent_issues = []
    for rt in recent_trouble:
        proj = db.query(Project).filter(Project.id == rt.project_id).first()
        creator = db.query(User).filter(User.id == rt.created_by).first()
        recent_issues.append({
            "id": rt.id,
            "title": rt.title,
            "project_name": proj.name if proj else "Unknown",
            "severity": rt.severity,
            "resolved_by": creator.full_name if creator else "System",
            "created_at": rt.created_at
        })
        
    # User roles distribution for charts
    roles_dist = db.query(User.role, func.count(User.id)).group_by(User.role).all()
    roles_chart = [{"name": role, "value": count} for role, count in roles_dist]
    
    # Document category distribution
    cat_dist = db.query(Document.category, func.count(Document.id)).group_by(Document.category).all()
    cat_chart = [{"name": cat, "value": count} for cat, count in cat_dist]

    # Troubleshooting severity distribution
    sev_dist = db.query(TroubleshootingRecord.severity, func.count(TroubleshootingRecord.id)).group_by(TroubleshootingRecord.severity).all()
    sev_chart = [{"name": sev, "value": count} for sev, count in sev_dist]
    
    # Monthly uploads activity trends (last 6 months)
    # Basic simulated/aggregate count for simplification
    trends_chart = [
        {"name": "Jan", "uploads": 4, "issues": 2},
        {"name": "Feb", "uploads": 7, "issues": 5},
        {"name": "Mar", "uploads": 12, "issues": 8},
        {"name": "Apr", "uploads": 9, "issues": 6},
        {"name": "May", "uploads": 18, "issues": 11},
        {"name": "Jun", "uploads": total_documents, "issues": total_issues}
    ]

    return {
        "total_projects": total_projects,
        "total_documents": total_documents,
        "total_issues": total_issues,
        "total_users": total_users,
        "recent_files": recent_files,
        "recent_issues": recent_issues,
        "roles_chart": roles_chart,
        "category_chart": cat_chart,
        "severity_chart": sev_chart,
        "trends_chart": trends_chart
    }

@router.get("/audit", response_model=List[AuditLogResponse], dependencies=[Depends(RoleChecker(["Admin"]))])
def get_audit_trail(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    """
    Returns the complete system audit trail. Restricted to Admin users.
    """
    logs = db.query(AuditLog).order_by(desc(AuditLog.timestamp)).limit(100).all()
    
    response_logs = []
    for log in logs:
        user = db.query(User).filter(User.id == log.user_id).first() if log.user_id else None
        response_logs.append(AuditLogResponse(
            id=log.id,
            user_id=log.user_id,
            username=user.username if user else "Anonymous",
            action=log.action,
            details=log.details,
            timestamp=log.timestamp,
            ip_address=log.ip_address
        ))
        
    return response_logs
