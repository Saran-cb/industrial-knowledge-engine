from fastapi import APIRouter, Depends, HTTPException, status, Request
from sqlalchemy.orm import Session
from typing import List
import uuid
from app.core.database import get_db
from app.core.security import get_current_user, RoleChecker
from app.models.project import Project, ProjectCreate, ProjectUpdate, ProjectResponse
from app.models.user import User
from app.services.audit_service import log_event

router = APIRouter(prefix="/projects", tags=["Projects"])

@router.post("", response_model=ProjectResponse, dependencies=[Depends(RoleChecker(["Admin", "Engineer"]))])
def create_project(
    project_in: ProjectCreate, 
    request: Request,
    db: Session = Depends(get_db), 
    current_user: User = Depends(get_current_user)
):
    project = Project(
        name=project_in.name,
        description=project_in.description,
        created_by=current_user.id
    )
    db.add(project)
    db.commit()
    db.refresh(project)
    
    log_event(db, "CREATE_PROJECT", f"Created project: {project.name}", user_id=current_user.id, request=request)
    return project

@router.get("", response_model=List[ProjectResponse])
def list_projects(include_archived: bool = False, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    query = db.query(Project)
    if not include_archived:
        query = query.filter(Project.is_archived == False)
    return query.all()

@router.get("/{project_id}", response_model=ProjectResponse)
def get_project(project_id: uuid.UUID, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
    return project

@router.put("/{project_id}", response_model=ProjectResponse, dependencies=[Depends(RoleChecker(["Admin", "Engineer"]))])
def update_project(
    project_id: uuid.UUID,
    project_in: ProjectUpdate,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
        
    for field, value in project_in.model_dump(exclude_unset=True).items():
        setattr(project, field, value)
        
    db.commit()
    db.refresh(project)
    
    log_event(db, "UPDATE_PROJECT", f"Updated project: {project.name} (Archived: {project.is_archived})", user_id=current_user.id, request=request)
    return project
