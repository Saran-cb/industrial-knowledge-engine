import io
import logging
import uuid
from datetime import datetime
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form, Request, Response
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.security import get_current_user, RoleChecker
from app.core.storage import storage_service
from app.models.document import Document, DocumentVersion, DocumentChunk, DocumentResponse, DocumentVersionResponse
from app.models.user import User
from app.services.audit_service import log_event
from app.services.document_parser import extract_text_from_document, chunk_text
from app.services.ai_service import get_embedding

router = APIRouter(prefix="/projects", tags=["Documents"])
logger = logging.getLogger(__name__)

@router.post("/{project_id}/documents", response_model=DocumentResponse, dependencies=[Depends(RoleChecker(["Admin", "Engineer"]))])
async def upload_document(
    project_id: uuid.UUID,
    request: Request,
    title: str = Form(...),
    category: str = Form(...),
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    # Read file content
    file_bytes = await file.read()
    file_size = len(file_bytes)
    
    # Check if a document with this title already exists in the project
    existing_doc = db.query(Document).filter(
        Document.project_id == project_id,
        Document.title == title
    ).first()
    
    if existing_doc:
        # Increment version
        new_version_num = existing_doc.latest_version + 1
        existing_doc.latest_version = new_version_num
        doc = existing_doc
    else:
        # Create new document record
        new_version_num = 1
        doc = Document(
            project_id=project_id,
            title=title,
            category=category,
            latest_version=new_version_num,
            created_by=current_user.id
        )
        db.add(doc)
        db.commit()
        db.refresh(doc)
        
    # Store physical file
    destination_path = f"projects/{project_id}/{doc.id}/v{new_version_num}/{file.filename}"
    uploaded_path = storage_service.upload_file(file_bytes, destination_path)
    
    # Create document version record
    doc_version = DocumentVersion(
        document_id=doc.id,
        version_number=new_version_num,
        file_name=file.filename,
        file_path=uploaded_path,
        file_size=file_size,
        uploaded_by=current_user.id
    )
    db.add(doc_version)
    db.commit()
    db.refresh(doc_version)
    
    # RAG Indexing: Extract text and generate embeddings
    extracted_text = extract_text_from_document(file_bytes, file.filename)
    if extracted_text.strip():
        chunks = chunk_text(extracted_text)
        for idx, text_chunk in enumerate(chunks):
            # Add metadata prefix to chunks to make title and category terms searchable
            meta_chunk = f"Document Title: {title}\nCategory: {category}\nContent: {text_chunk}"
            embedding_vector = get_embedding(meta_chunk)
            chunk_record = DocumentChunk(
                document_version_id=doc_version.id,
                chunk_index=idx,
                content=meta_chunk,
                embedding=embedding_vector
            )
            db.add(chunk_record)
        db.commit()
        logger.info(f"Indexed document {title} v{new_version_num} with {len(chunks)} chunks.")
    else:
        logger.warning(f"No text extracted from document {title} version {new_version_num}.")
        
    log_event(db, "UPLOAD_DOCUMENT", f"Uploaded document version: {title} v{new_version_num} (Size: {file_size} bytes)", user_id=current_user.id, request=request)
    
    # Refresh to load versions relation
    db.refresh(doc)
    return doc

@router.get("/{project_id}/documents", response_model=List[DocumentResponse])
def list_documents(project_id: uuid.UUID, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    docs = db.query(Document).filter(Document.project_id == project_id).all()
    
    # Attach uploader name & creator name helper information
    for doc in docs:
        creator = db.query(User).filter(User.id == doc.created_by).first()
        doc.creator_name = creator.full_name if creator else "System"
        
        # Load versions
        versions = db.query(DocumentVersion).filter(DocumentVersion.document_id == doc.id).order_by(DocumentVersion.version_number.desc()).all()
        for v in versions:
            uploader = db.query(User).filter(User.id == v.uploaded_by).first()
            v.uploader_name = uploader.full_name if uploader else "System"
        doc.versions = versions
        
    return docs

@router.get("/documents/{document_id}/download/{version_num}")
def download_document_version(
    document_id: uuid.UUID,
    version_num: int,
    request: Request,
    inline: bool = False,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    doc_ver = db.query(DocumentVersion).filter(
        DocumentVersion.document_id == document_id,
        DocumentVersion.version_number == version_num
    ).first()
    
    if not doc_ver:
        raise HTTPException(status_code=404, detail="Document version not found")
        
    doc = db.query(Document).filter(Document.id == document_id).first()
    
    # Download file content
    file_bytes = storage_service.download_file(doc_ver.file_path)
    
    log_event(db, "DOWNLOAD_DOCUMENT", f"Downloaded document: {doc.title if doc else 'unknown'} v{version_num}", user_id=current_user.id, request=request)
    
    # Determine basic media type
    media_type = "application/octet-stream"
    if doc_ver.file_name.endswith(".pdf"):
        media_type = "application/pdf"
    elif doc_ver.file_name.endswith(".png"):
        media_type = "image/png"
    elif doc_ver.file_name.endswith(".jpg") or doc_ver.file_name.endswith(".jpeg"):
        media_type = "image/jpeg"
        
    disposition = "inline" if inline else f"attachment; filename={doc_ver.file_name}"
        
    return Response(
        content=file_bytes,
        media_type=media_type,
        headers={"Content-Disposition": disposition}
    )

@router.delete("/documents/{document_id}", dependencies=[Depends(RoleChecker(["Admin"]))])
def delete_document(
    document_id: uuid.UUID,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    doc = db.query(Document).filter(Document.id == document_id).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")
        
    log_event(db, "DELETE_DOCUMENT", f"Deleted document: {doc.title}", user_id=current_user.id, request=request)
    db.delete(doc)
    db.commit()
    return {"status": "success", "message": "Document deleted successfully"}
