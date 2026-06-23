import uuid
import json
from fastapi import APIRouter, Depends, HTTPException, Query, Request
from sqlalchemy import text, desc
from sqlalchemy.orm import Session
from typing import List, Dict, Any, Optional
from app.core.database import get_db
from app.core.security import get_current_user
from app.models.document import Document, DocumentVersion, DocumentChunk
from app.models.troubleshooting import TroubleshootingRecord, TroubleshootingEmbedding
from app.models.note import Note, NoteEmbedding
from app.models.project import Project
from app.models.user import User
from app.services.ai_service import get_embedding, generate_rag_answer
from app.services.audit_service import log_event

router = APIRouter(prefix="/search", tags=["AI Search"])

def py_cosine_distance(v1: List[float], v2: Any) -> float:
    """
    Pure Python cosine distance fallback for SQLite database runs.
    """
    if not v1 or not v2:
        return 1.0
    
    # Handle possible string/json parsing for SQLite JSON fields
    if isinstance(v2, str):
        try:
            v2 = json.loads(v2)
        except Exception:
            return 1.0
            
    try:
        dot = sum(a * b for a, b in zip(v1, v2))
        sum1 = sum(a * a for a in v1)
        sum2 = sum(b * b for b in v2)
        if sum1 > 0 and sum2 > 0:
            sim = dot / ((sum1 ** 0.5) * (sum2 ** 0.5))
            return float(1.0 - sim)
    except Exception:
        pass
        
    return 1.0

@router.get("/project/{project_id}")
def project_search(
    project_id: uuid.UUID,
    query: str,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Project-specific AI Search.
    Indexes both troubleshooting records and document chunks.
    Detects queries like 'Show latest architecture drawing' using rule matching
    to return direct document metadata.
    """
    query_lower = query.lower()
    # 1. Version Intelligence special checks
    doc_query = db.query(Document).filter(Document.project_id == project_id)
    all_docs = doc_query.all()
    
    matched_doc = None
    best_score = 0
    query_words = [w for w in query_lower.split() if len(w) > 3]
    if not query_words:
        query_words = [w for w in query_lower.split()]
        
    for doc in all_docs:
        doc_title_lower = doc.title.lower()
        # If the query matches the document title, trigger document card directly
        if query_lower in doc_title_lower or doc_title_lower in query_lower:
            matched_doc = doc
            best_score = 10
            break
            
        score = sum(1 for w in query_words if w in doc_title_lower)
        if doc.category.lower() in query_lower:
            score += 1
        if "latest" in query_lower or "show" in query_lower:
            score += 1
        if score > best_score:
            best_score = score
            matched_doc = doc
            
    is_doc_lookup = (best_score >= 10) or any(term in query_lower for term in ["drawing", "architecture", "sop", "manual", "latest", "show"])
    if is_doc_lookup and matched_doc:
                
        if matched_doc and best_score >= 1:
            latest_version = db.query(DocumentVersion).filter(
                DocumentVersion.document_id == matched_doc.id,
                DocumentVersion.version_number == matched_doc.latest_version
            ).first()
            if latest_version:
                uploader = db.query(User).filter(User.id == latest_version.uploaded_by).first()
                uploader_name = uploader.full_name if uploader else "System"
                
                log_event(db, "AI_SEARCH", f"Project AI Search: version intelligence triggered for '{query}'", user_id=current_user.id, request=request)
                
                # Check file extension to see if we can recommend direct image preview
                is_image = latest_version.file_name.split(".")[-1].lower() in ["png", "jpg", "jpeg"]
                preview_note = "📷 (You can view the drawing directly in the file list above or download below)" if is_image else ""
                
                return {
                    "answer": f"Here is the document/drawing matching your request:\n\n"
                              f"### 📄 **{matched_doc.title}** (v{latest_version.version_number})\n"
                              f"- **Category**: {matched_doc.category}\n"
                              f"- **File Name**: `{latest_version.file_name}`\n"
                              f"- **Size**: {latest_version.file_size / 1024:.2f} KB\n"
                              f"- **Uploaded By**: {uploader_name}\n"
                              f"- **Uploaded Date**: {latest_version.uploaded_at.strftime('%d-%b-%Y %H:%M:%S')}\n\n"
                              f"{preview_note}\n"
                              f"🔗 **[Download File](/api/v1/projects/documents/{matched_doc.id}/download/{latest_version.version_number})**",
                    "sources": [{
                        "type": "document",
                        "title": matched_doc.title,
                        "file_name": latest_version.file_name,
                        "version": latest_version.version_number,
                        "uploader": uploader_name,
                        "uploaded_at": latest_version.uploaded_at
                    }]
                }

    # 2. Semantic RAG Search
    query_vector = get_embedding(query)
    is_sqlite = db.bind.dialect.name == "sqlite"
    
    # Query Document Chunks
    if is_sqlite:
        all_chunks = db.query(
            DocumentChunk,
            Document.title,
            DocumentVersion.version_number
        ).join(DocumentVersion, DocumentChunk.document_version_id == DocumentVersion.id) \
         .join(Document, DocumentVersion.document_id == Document.id) \
         .filter(Document.project_id == project_id) \
         .all()
         
        doc_results = []
        for chunk, title, ver in all_chunks:
            dist = py_cosine_distance(query_vector, chunk.embedding)
            doc_results.append((chunk, dist, title, ver))
        doc_results.sort(key=lambda x: x[1])
        doc_results = doc_results[:4]
    else:
        doc_results = db.query(
            DocumentChunk,
            DocumentChunk.embedding.cosine_distance(query_vector).label("distance"),
            Document.title,
            DocumentVersion.version_number
        ).join(DocumentVersion, DocumentChunk.document_version_id == DocumentVersion.id) \
         .join(Document, DocumentVersion.document_id == Document.id) \
         .filter(Document.project_id == project_id) \
         .order_by("distance") \
         .limit(4) \
         .all()

    # Query Troubleshooting Embeddings
    if is_sqlite:
        all_trouble = db.query(
            TroubleshootingEmbedding,
            TroubleshootingRecord.title,
            TroubleshootingRecord.resolution,
            TroubleshootingRecord.created_by,
            TroubleshootingRecord.created_at
        ).join(TroubleshootingRecord, TroubleshootingEmbedding.troubleshooting_id == TroubleshootingRecord.id) \
         .filter(TroubleshootingRecord.project_id == project_id) \
         .all()
         
        trouble_results = []
        for emb, title, resolution, creator_id, created_at in all_trouble:
            dist = py_cosine_distance(query_vector, emb.embedding)
            trouble_results.append((emb, dist, title, resolution, creator_id, created_at))
        trouble_results.sort(key=lambda x: x[1])
        trouble_results = trouble_results[:3]
    else:
        trouble_results = db.query(
            TroubleshootingEmbedding,
            TroubleshootingEmbedding.embedding.cosine_distance(query_vector).label("distance"),
            TroubleshootingRecord.title,
            TroubleshootingRecord.resolution,
            TroubleshootingRecord.created_by,
            TroubleshootingRecord.created_at
        ).join(TroubleshootingRecord, TroubleshootingEmbedding.troubleshooting_id == TroubleshootingRecord.id) \
         .filter(TroubleshootingRecord.project_id == project_id) \
         .order_by("distance") \
         .limit(3) \
         .all()

    # Query Note Embeddings
    if is_sqlite:
        all_notes = db.query(
            NoteEmbedding,
            Note.title,
            Note.content,
            Note.created_by,
            Note.created_at
        ).join(Note, NoteEmbedding.note_id == Note.id) \
         .filter(Note.project_id == project_id) \
         .all()
         
        note_results = []
        for emb, title, content, creator_id, created_at in all_notes:
            dist = py_cosine_distance(query_vector, emb.embedding)
            note_results.append((emb, dist, title, content, creator_id, created_at))
        note_results.sort(key=lambda x: x[1])
        note_results = note_results[:3]
    else:
        note_results = db.query(
            NoteEmbedding,
            NoteEmbedding.embedding.cosine_distance(query_vector).label("distance"),
            Note.title,
            Note.content,
            Note.created_by,
            Note.created_at
        ).join(Note, NoteEmbedding.note_id == Note.id) \
         .filter(Note.project_id == project_id) \
         .order_by("distance") \
         .limit(3) \
         .all()

    # Construct context list
    contexts = []
    sources = []
    
    for chunk, dist, title, ver in doc_results:
        if dist < 0.6:  # reasonable threshold
            contexts.append({
                "source_title": title,
                "version": ver,
                "content": chunk.content
            })
            sources.append({
                "type": "document",
                "title": title,
                "snippet": chunk.content[:200],
                "relevance": float(1 - dist)
            })

    # If no semantic matches were found (e.g. because embedding model is blocked/offline), run keyword text overlap matching
    if not contexts:
        q_words = set(query_lower.split())
        keyword_results = []
        if not is_sqlite:
            all_chunks = db.query(
                DocumentChunk,
                Document.title,
                DocumentVersion.version_number
            ).join(DocumentVersion, DocumentChunk.document_version_id == DocumentVersion.id) \
             .join(Document, DocumentVersion.document_id == Document.id) \
             .filter(Document.project_id == project_id) \
             .all()
             
        for chunk, title, ver in all_chunks:
            content_lower = chunk.content.lower()
            matches = sum(1 for w in q_words if w in content_lower)
            overlap = matches / len(q_words) if q_words else 0
            dist = 1.0 - overlap
            if overlap > 0.05:  # any match
                keyword_results.append((chunk, dist, title, ver))
                
        keyword_results.sort(key=lambda x: x[1])
        for chunk, dist, title, ver in keyword_results[:4]:
            contexts.append({
                "source_title": title,
                "version": ver,
                "content": chunk.content
            })
            sources.append({
                "type": "document",
                "title": title,
                "snippet": chunk.content[:200],
                "relevance": float(1 - dist)
            })

    for emb, dist, title, resolution, creator_id, created_at in trouble_results:
        if dist < 0.6:
            creator = db.query(User).filter(User.id == creator_id).first()
            creator_name = creator.full_name if creator else "System"
            contexts.append({
                "source_title": f"Troubleshooting: {title}",
                "content": emb.content
            })
            sources.append({
                "type": "troubleshooting",
                "title": title,
                "resolution": resolution,
                "resolved_by": creator_name,
                "date": created_at.strftime("%d-%b-%Y"),
                "relevance": float(1 - dist)
            })

    for emb, dist, title, content, creator_id, created_at in note_results:
        if dist < 0.6:
            creator = db.query(User).filter(User.id == creator_id).first()
            creator_name = creator.full_name if creator else "System"
            contexts.append({
                "source_title": f"Note: {title}",
                "content": content
            })
            sources.append({
                "type": "note",
                "title": title,
                "created_by": creator_name,
                "date": created_at.strftime("%d-%b-%Y"),
                "relevance": float(1 - dist)
            })

    has_trouble_source = any(s["type"] == "troubleshooting" for s in sources)
    if not has_trouble_source:
        q_words = set(query_lower.split())
        tr_keyword_results = []
        if not is_sqlite:
            all_trouble = db.query(
                TroubleshootingEmbedding,
                TroubleshootingRecord.title,
                TroubleshootingRecord.resolution,
                TroubleshootingRecord.created_by,
                TroubleshootingRecord.created_at
            ).join(TroubleshootingRecord, TroubleshootingEmbedding.troubleshooting_id == TroubleshootingRecord.id) \
             .filter(TroubleshootingRecord.project_id == project_id) \
             .all()
             
        for emb, title, resolution, creator_id, created_at in all_trouble:
            content_lower = emb.content.lower()
            matches = sum(1 for w in q_words if w in content_lower)
            overlap = matches / len(q_words) if q_words else 0
            dist = 1.0 - overlap
            if overlap > 0.05:
                tr_keyword_results.append((emb, dist, title, resolution, creator_id, created_at))
                
        tr_keyword_results.sort(key=lambda x: x[1])
        for emb, dist, title, resolution, creator_id, created_at in tr_keyword_results[:3]:
            creator = db.query(User).filter(User.id == creator_id).first()
            creator_name = creator.full_name if creator else "System"
            contexts.append({
                "source_title": f"Troubleshooting: {title}",
                "content": emb.content
            })
            sources.append({
                "type": "troubleshooting",
                "title": title,
                "resolution": resolution,
                "resolved_by": creator_name,
                "date": created_at.strftime("%d-%b-%Y"),
                "relevance": float(1 - dist)
            })

    has_note_source = any(s["type"] == "note" for s in sources)
    if not has_note_source:
        q_words = set(query_lower.split())
        note_keyword_results = []
        if not is_sqlite:
            all_notes = db.query(
                NoteEmbedding,
                Note.title,
                Note.content,
                Note.created_by,
                Note.created_at
            ).join(Note, NoteEmbedding.note_id == Note.id) \
             .filter(Note.project_id == project_id) \
             .all()
             
        for emb, title, content, creator_id, created_at in all_notes:
            content_lower = emb.content.lower()
            matches = sum(1 for w in q_words if w in content_lower)
            overlap = matches / len(q_words) if q_words else 0
            dist = 1.0 - overlap
            if overlap > 0.05:
                note_keyword_results.append((emb, dist, title, content, creator_id, created_at))
                
        note_keyword_results.sort(key=lambda x: x[1])
        for emb, dist, title, content, creator_id, created_at in note_keyword_results[:3]:
            creator = db.query(User).filter(User.id == creator_id).first()
            creator_name = creator.full_name if creator else "System"
            contexts.append({
                "source_title": f"Note: {title}",
                "content": content
            })
            sources.append({
                "type": "note",
                "title": title,
                "created_by": creator_name,
                "date": created_at.strftime("%d-%b-%Y"),
                "relevance": float(1 - dist)
            })

    # Generate answer with RAG
    answer = generate_rag_answer(query, contexts)
    
    log_event(db, "AI_SEARCH", f"Project AI Search: {query}", user_id=current_user.id, request=request)
    
    return {
        "answer": answer,
        "sources": sources
    }

@router.get("/global")
def global_search(
    query: str,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Global AI Search across all projects.
    """
    query_vector = get_embedding(query)
    is_sqlite = db.bind.dialect.name == "sqlite"
    query_lower = query.lower()
    
    # Query Document Chunks globally
    if is_sqlite:
        all_chunks = db.query(
            DocumentChunk,
            Document.title,
            DocumentVersion.version_number,
            Project.name.label("project_name")
        ).join(DocumentVersion, DocumentChunk.document_version_id == DocumentVersion.id) \
         .join(Document, DocumentVersion.document_id == Document.id) \
         .join(Project, Document.project_id == Project.id) \
         .all()
         
        doc_results = []
        for chunk, title, ver, proj_name in all_chunks:
            dist = py_cosine_distance(query_vector, chunk.embedding)
            doc_results.append((chunk, dist, title, ver, proj_name))
        doc_results.sort(key=lambda x: x[1])
        doc_results = doc_results[:5]
    else:
        doc_results = db.query(
            DocumentChunk,
            DocumentChunk.embedding.cosine_distance(query_vector).label("distance"),
            Document.title,
            DocumentVersion.version_number,
            Project.name.label("project_name")
        ).join(DocumentVersion, DocumentChunk.document_version_id == DocumentVersion.id) \
         .join(Document, DocumentVersion.document_id == Document.id) \
         .join(Project, Document.project_id == Project.id) \
         .order_by("distance") \
         .limit(5) \
         .all()

    # Query Troubleshooting Embeddings globally
    if is_sqlite:
        all_trouble = db.query(
            TroubleshootingEmbedding,
            TroubleshootingRecord.title,
            TroubleshootingRecord.resolution,
            TroubleshootingRecord.created_by,
            TroubleshootingRecord.created_at,
            Project.name.label("project_name")
        ).join(TroubleshootingRecord, TroubleshootingEmbedding.troubleshooting_id == TroubleshootingRecord.id) \
         .join(Project, TroubleshootingRecord.project_id == Project.id) \
         .all()
         
        trouble_results = []
        for emb, title, resolution, creator_id, created_at, proj_name in all_trouble:
            dist = py_cosine_distance(query_vector, emb.embedding)
            trouble_results.append((emb, dist, title, resolution, creator_id, created_at, proj_name))
        trouble_results.sort(key=lambda x: x[1])
        trouble_results = trouble_results[:4]
    else:
        trouble_results = db.query(
            TroubleshootingEmbedding,
            TroubleshootingEmbedding.embedding.cosine_distance(query_vector).label("distance"),
            TroubleshootingRecord.title,
            TroubleshootingRecord.resolution,
            TroubleshootingRecord.created_by,
            TroubleshootingRecord.created_at,
            Project.name.label("project_name")
        ).join(TroubleshootingRecord, TroubleshootingEmbedding.troubleshooting_id == TroubleshootingRecord.id) \
         .join(Project, TroubleshootingRecord.project_id == Project.id) \
         .order_by("distance") \
         .limit(4) \
         .all()

    contexts = []
    sources = []
    
    for chunk, dist, title, ver, proj_name in doc_results:
        if dist < 0.6:
            contexts.append({
                "source_title": f"[{proj_name}] {title}",
                "version": ver,
                "content": chunk.content
            })
            sources.append({
                "type": "document",
                "project_name": proj_name,
                "title": title,
                "snippet": chunk.content[:200],
                "relevance": float(1 - dist)
            })

    # Global text match fallback
    if not contexts:
        q_words = set(query_lower.split())
        keyword_results = []
        if not is_sqlite:
            all_chunks = db.query(
                DocumentChunk,
                Document.title,
                DocumentVersion.version_number,
                Project.name.label("project_name")
            ).join(DocumentVersion, DocumentChunk.document_version_id == DocumentVersion.id) \
             .join(Document, DocumentVersion.document_id == Document.id) \
             .join(Project, Document.project_id == Project.id) \
             .all()
             
        for chunk, title, ver, proj_name in all_chunks:
            content_lower = chunk.content.lower()
            matches = sum(1 for w in q_words if w in content_lower)
            overlap = matches / len(q_words) if q_words else 0
            dist = 1.0 - overlap
            if overlap > 0.05:
                keyword_results.append((chunk, dist, title, ver, proj_name))
                
        keyword_results.sort(key=lambda x: x[1])
        for chunk, dist, title, ver, proj_name in keyword_results[:5]:
            contexts.append({
                "source_title": f"[{proj_name}] {title}",
                "version": ver,
                "content": chunk.content
            })
            sources.append({
                "type": "document",
                "project_name": proj_name,
                "title": title,
                "snippet": chunk.content[:200],
                "relevance": float(1 - dist)
            })

    for emb, dist, title, resolution, creator_id, created_at, proj_name in trouble_results:
        if dist < 0.6:
            creator = db.query(User).filter(User.id == creator_id).first()
            creator_name = creator.full_name if creator else "System"
            contexts.append({
                "source_title": f"[{proj_name}] Troubleshooting: {title}",
                "content": emb.content
            })
            sources.append({
                "type": "troubleshooting",
                "project_name": proj_name,
                "title": title,
                "resolution": resolution,
                "resolved_by": creator_name,
                "date": created_at.strftime("%d-%b-%Y"),
                "relevance": float(1 - dist)
            })

    has_trouble_source = any(s["type"] == "troubleshooting" for s in sources)
    if not has_trouble_source:
        q_words = set(query_lower.split())
        tr_keyword_results = []
        if not is_sqlite:
            all_trouble = db.query(
                TroubleshootingEmbedding,
                TroubleshootingRecord.title,
                TroubleshootingRecord.resolution,
                TroubleshootingRecord.created_by,
                TroubleshootingRecord.created_at,
                Project.name.label("project_name")
            ).join(TroubleshootingRecord, TroubleshootingEmbedding.troubleshooting_id == TroubleshootingRecord.id) \
             .join(Project, TroubleshootingRecord.project_id == Project.id) \
             .all()
             
        for emb, title, resolution, creator_id, created_at, proj_name in all_trouble:
            content_lower = emb.content.lower()
            matches = sum(1 for w in q_words if w in content_lower)
            overlap = matches / len(q_words) if q_words else 0
            dist = 1.0 - overlap
            if overlap > 0.05:
                tr_keyword_results.append((emb, dist, title, resolution, creator_id, created_at, proj_name))
                
        tr_keyword_results.sort(key=lambda x: x[1])
        for emb, dist, title, resolution, creator_id, created_at, proj_name in tr_keyword_results[:4]:
            creator = db.query(User).filter(User.id == creator_id).first()
            creator_name = creator.full_name if creator else "System"
            contexts.append({
                "source_title": f"[{proj_name}] Troubleshooting: {title}",
                "content": emb.content
            })
            sources.append({
                "type": "troubleshooting",
                "project_name": proj_name,
                "title": title,
                "resolution": resolution,
                "resolved_by": creator_name,
                "date": created_at.strftime("%d-%b-%Y"),
                "relevance": float(1 - dist)
            })

    answer = generate_rag_answer(query, contexts)
    
    log_event(db, "GLOBAL_AI_SEARCH", f"Global AI Search: {query}", user_id=current_user.id, request=request)
    
    return {
        "answer": answer,
        "sources": sources
    }
