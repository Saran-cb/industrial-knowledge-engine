import uuid
from fastapi import APIRouter, Depends, HTTPException, status, Request
from sqlalchemy.orm import Session
from typing import List
from app.core.database import get_db
from app.core.security import get_current_user, RoleChecker
from app.models.note import (
    Note,
    NoteEmbedding,
    NoteCreate,
    NoteUpdate,
    NoteResponse
)
from app.models.user import User
from app.services.audit_service import log_event
from app.services.ai_service import get_embedding

router = APIRouter(prefix="/projects", tags=["Notes"])

def _update_note_embeddings(db: Session, note: Note):
    # Delete existing embeddings for this note
    db.query(NoteEmbedding).filter(
        NoteEmbedding.note_id == note.id
    ).delete()
    
    # Generate combined search text
    search_text = (
        f"Note Title: {note.title}\n"
        f"Content: {note.content}"
    )
    
    emb_vector = get_embedding(search_text)
    new_embedding = NoteEmbedding(
        note_id=note.id,
        content=search_text,
        embedding=emb_vector
    )
    db.add(new_embedding)
    db.commit()

@router.post("/{project_id}/notes", response_model=NoteResponse)
def create_note(
    project_id: uuid.UUID,
    note_in: NoteCreate,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    note = Note(
        project_id=project_id,
        title=note_in.title,
        content=note_in.content,
        created_by=current_user.id
    )
    db.add(note)
    db.commit()
    db.refresh(note)
    
    # Index for search
    _update_note_embeddings(db, note)
    
    log_event(db, "CREATE_NOTE", f"Created notepad note: {note.title}", user_id=current_user.id, request=request)
    
    note.creator_name = current_user.full_name
    return note

@router.get("/{project_id}/notes", response_model=List[NoteResponse])
def list_notes(
    project_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    notes = db.query(Note).filter(Note.project_id == project_id).all()
    
    for n in notes:
        creator = db.query(User).filter(User.id == n.created_by).first()
        n.creator_name = creator.full_name if creator else "System"
        
    return notes

@router.get("/notes/{note_id}", response_model=NoteResponse)
def get_note(
    note_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    note = db.query(Note).filter(Note.id == note_id).first()
    if not note:
        raise HTTPException(status_code=404, detail="Note not found")
        
    creator = db.query(User).filter(User.id == note.created_by).first()
    note.creator_name = creator.full_name if creator else "System"
    return note

@router.put("/notes/{note_id}", response_model=NoteResponse)
def update_note(
    note_id: uuid.UUID,
    note_in: NoteUpdate,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    note = db.query(Note).filter(Note.id == note_id).first()
    if not note:
        raise HTTPException(status_code=404, detail="Note not found")
        
    if note_in.title is not None:
        note.title = note_in.title
    if note_in.content is not None:
        note.content = note_in.content
        
    db.commit()
    db.refresh(note)
    
    # Update search embeddings
    _update_note_embeddings(db, note)
    
    log_event(db, "UPDATE_NOTE", f"Updated notepad note: {note.title}", user_id=current_user.id, request=request)
    
    creator = db.query(User).filter(User.id == note.created_by).first()
    note.creator_name = creator.full_name if creator else "System"
    return note

@router.delete("/notes/{note_id}")
def delete_note(
    note_id: uuid.UUID,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    note = db.query(Note).filter(Note.id == note_id).first()
    if not note:
        raise HTTPException(status_code=404, detail="Note not found")
        
    log_event(db, "DELETE_NOTE", f"Deleted notepad note: {note.title}", user_id=current_user.id, request=request)
    db.delete(note)
    db.commit()
    return {"status": "success", "message": "Note deleted successfully"}
