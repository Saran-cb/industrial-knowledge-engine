import uuid
from fastapi import APIRouter, Depends, HTTPException, status, Request
from sqlalchemy.orm import Session
from typing import List
from app.core.database import get_db
from app.core.security import get_current_user, RoleChecker
from app.models.troubleshooting import (
    TroubleshootingRecord,
    TroubleshootingEmbedding,
    TroubleshootingCreate,
    TroubleshootingUpdate,
    TroubleshootingResponse
)
from app.models.user import User
from app.services.audit_service import log_event
from app.services.ai_service import get_embedding

router = APIRouter(prefix="/projects", tags=["Troubleshooting"])

def _update_troubleshooting_embeddings(db: Session, record: TroubleshootingRecord):
    # Delete existing embeddings for this record
    db.query(TroubleshootingEmbedding).filter(
        TroubleshootingEmbedding.troubleshooting_id == record.id
    ).delete()
    
    # Generate combined search text
    search_text = (
        f"Issue: {record.title}\n"
        f"Description: {record.description}\n"
        f"Equipment: {record.equipment_name}\n"
        f"Category: {record.category}\n"
        f"Root Cause: {record.root_cause}\n"
        f"Resolution: {record.resolution}"
    )
    
    emb_vector = get_embedding(search_text)
    new_embedding = TroubleshootingEmbedding(
        troubleshooting_id=record.id,
        content=search_text,
        embedding=emb_vector
    )
    db.add(new_embedding)
    db.commit()

@router.post("/{project_id}/troubleshooting", response_model=TroubleshootingResponse, dependencies=[Depends(RoleChecker(["Admin", "Engineer"]))])
def create_troubleshooting_record(
    project_id: uuid.UUID,
    record_in: TroubleshootingCreate,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    record = TroubleshootingRecord(
        project_id=project_id,
        title=record_in.title,
        description=record_in.description,
        root_cause=record_in.root_cause,
        resolution=record_in.resolution,
        equipment_name=record_in.equipment_name,
        category=record_in.category,
        severity=record_in.severity,
        attachments=record_in.attachments or [],
        created_by=current_user.id,
        updated_by=current_user.id
    )
    db.add(record)
    db.commit()
    db.refresh(record)
    
    # Index for search
    _update_troubleshooting_embeddings(db, record)
    
    log_event(db, "CREATE_TROUBLESHOOTING", f"Created troubleshooting record: {record.title}", user_id=current_user.id, request=request)
    
    # Attach helper names
    record.creator_name = current_user.full_name
    record.modifier_name = current_user.full_name
    return record

@router.get("/{project_id}/troubleshooting", response_model=List[TroubleshootingResponse])
def list_troubleshooting_records(
    project_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    records = db.query(TroubleshootingRecord).filter(TroubleshootingRecord.project_id == project_id).all()
    
    for r in records:
        creator = db.query(User).filter(User.id == r.created_by).first()
        r.creator_name = creator.full_name if creator else "System"
        
        modifier = db.query(User).filter(User.id == r.updated_by).first()
        r.modifier_name = modifier.full_name if modifier else "System"
        
    return records

@router.get("/troubleshooting/{record_id}", response_model=TroubleshootingResponse)
def get_troubleshooting_record(
    record_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    r = db.query(TroubleshootingRecord).filter(TroubleshootingRecord.id == record_id).first()
    if not r:
        raise HTTPException(status_code=404, detail="Troubleshooting record not found")
        
    creator = db.query(User).filter(User.id == r.created_by).first()
    r.creator_name = creator.full_name if creator else "System"
    
    modifier = db.query(User).filter(User.id == r.updated_by).first()
    r.modifier_name = modifier.full_name if modifier else "System"
    
    return r

@router.put("/troubleshooting/{record_id}", response_model=TroubleshootingResponse, dependencies=[Depends(RoleChecker(["Admin", "Engineer"]))])
def update_troubleshooting_record(
    record_id: uuid.UUID,
    record_in: TroubleshootingUpdate,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    record = db.query(TroubleshootingRecord).filter(TroubleshootingRecord.id == record_id).first()
    if not record:
        raise HTTPException(status_code=404, detail="Troubleshooting record not found")
        
    for field, value in record_in.model_dump(exclude_unset=True).items():
        setattr(record, field, value)
        
    record.updated_by = current_user.id
    db.commit()
    db.refresh(record)
    
    # Update index
    _update_troubleshooting_embeddings(db, record)
    
    log_event(db, "UPDATE_TROUBLESHOOTING", f"Updated troubleshooting record: {record.title}", user_id=current_user.id, request=request)
    
    creator = db.query(User).filter(User.id == record.created_by).first()
    record.creator_name = creator.full_name if creator else "System"
    record.modifier_name = current_user.full_name
    return record

@router.delete("/troubleshooting/{record_id}", dependencies=[Depends(RoleChecker(["Admin"]))])
def delete_troubleshooting_record(
    record_id: uuid.UUID,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    record = db.query(TroubleshootingRecord).filter(TroubleshootingRecord.id == record_id).first()
    if not record:
        raise HTTPException(status_code=404, detail="Troubleshooting record not found")
        
    log_event(db, "DELETE_TROUBLESHOOTING", f"Deleted troubleshooting record: {record.title}", user_id=current_user.id, request=request)
    db.delete(record)
    db.commit()
    return {"status": "success", "message": "Record deleted successfully"}
