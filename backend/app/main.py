import logging
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.core.config import settings
from app.core.database import init_db, SessionLocal
from app.core.security import get_password_hash
from app.models.user import User
from app.routers import auth, projects, documents, troubleshooting, search, dashboard, notes
from app.models.note import Note, NoteEmbedding

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = FastAPI(
    title=settings.PROJECT_NAME,
    openapi_url=f"{settings.API_V1_STR}/openapi.json"
)

# CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Adjust for production
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Mount API Routers
app.include_router(auth.router, prefix=settings.API_V1_STR)
app.include_router(projects.router, prefix=settings.API_V1_STR)
app.include_router(documents.router, prefix=settings.API_V1_STR)
app.include_router(troubleshooting.router, prefix=settings.API_V1_STR)
app.include_router(search.router, prefix=settings.API_V1_STR)
app.include_router(dashboard.router, prefix=settings.API_V1_STR)
app.include_router(notes.router, prefix=settings.API_V1_STR)

@app.on_event("startup")
def on_startup():
    logger.info("Initializing Database...")
    init_db()
    
    # Seed default users
    db = SessionLocal()
    try:
        # 1. Admin (Saran)
        saran = db.query(User).filter(User.username == "saran").first()
        if not saran:
            db.add(User(
                username="saran",
                hashed_password=get_password_hash("password123"),
                full_name="Saran",
                role="Admin"
            ))
            logger.info("Seeded default Admin: saran / password123")
            
        # 2. Engineer
        eng = db.query(User).filter(User.username == "engineer").first()
        if not eng:
            db.add(User(
                username="engineer",
                hashed_password=get_password_hash("password123"),
                full_name="Engineer User",
                role="Engineer"
            ))
            logger.info("Seeded default Engineer: engineer / password123")

        # 3. Viewer
        view = db.query(User).filter(User.username == "viewer").first()
        if not view:
            db.add(User(
                username="viewer",
                hashed_password=get_password_hash("password123"),
                full_name="Viewer User",
                role="Viewer"
            ))
            logger.info("Seeded default Viewer: viewer / password123")

        db.commit()
    except Exception as e:
        logger.error(f"Error during seeding default users: {e}")
        db.rollback()
    finally:
        db.close()

@app.get("/")
def read_root():
    return {"message": "Welcome to the Industrial Knowledge Management API"}
