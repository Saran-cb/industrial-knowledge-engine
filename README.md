# Industrial Project Knowledge Management & Documentation System

An enterprise-ready Knowledge Management & Documentation system built for industrial facilities to query, search, archive, version control, and analyze operational drawings, SOPs, manual records, and troubleshooting procedures.

## Core Capabilities

1. **Workspace Partitioning**: Dedicated workspaces for distinct industrial sites or engineering projects to prevent data cross-contamination.
2. **Strict Version Control**: Multi-version document history tracking (PDF, Word, Excel, Images) with metadata uploader and uploader validation.
3. **Retrieval-Augmented Generation (RAG)**: Context-aware vector searches powered by PostgreSQL `pgvector` and Sentence-Transformers, enabling semantic questioning and preventing hallucinations.
4. **Knowledge Logging (Troubleshooting)**: Standardized troubleshooting archives capturing Equipment, Root Cause, and exact Resolutions.
5. **Unified Audit Logs**: Automatic tracking of login, document upload/download, project changes, and troubleshooting events.

---

## Technical Stack

- **Frontend**: React (v19) + TypeScript + Material UI (MUI v6) + Vite + Recharts
- **Backend**: FastAPI (Python 3.11) + SQLAlchemy + SQLModel/pgvector
- **Database**: PostgreSQL (v15) + `pgvector` extension
- **Storage**: MinIO Object Storage (S3-compatible API)
- **Deployment**: Docker Compose

---

## Installation & Launch Instructions

### Prerequisites
- Install **Docker** & **Docker Compose**.
- Install **Node.js** (v18+) if executing frontend tasks outside Docker.
- Install **Python 3.11** if executing backend tasks outside Docker.

### 1. Unified Launch (Docker Compose)
From the root workspace directory, run:
```bash
docker-compose up --build
```
This spins up:
- **PostgreSQL Database** on port `5432`
- **MinIO Object Storage Console** on port `9001` (API on `9000`)
- **FastAPI API Server** on port `8000` (interactive Swagger UI available at `http://localhost:8000/docs`)
- **React Frontend Server** on port `80` (accessible at `http://localhost`)

### 2. Manual Development Launch

#### A. Database & Object Storage (MinIO)
Ensure PostgreSQL and MinIO are running locally or via Docker. Run:
```bash
docker-compose up -d db minio
```

#### B. FastAPI Backend
1. Navigate to the backend folder:
   ```bash
   cd backend
   ```
2. Create and activate a python virtual environment:
   ```bash
   python -m venv venv
   source venv/bin/activate  # On Windows: venv\Scripts\activate
   ```
3. Install dependencies:
   ```bash
   pip install -r requirements.txt
   ```
4. Start FastAPI server:
   ```bash
   uvicorn app.main:app --reload
   ```

#### C. React Frontend
1. Navigate to the frontend folder:
   ```bash
   cd frontend
   ```
2. Install dependencies:
   ```bash
   npm install --legacy-peer-deps
   ```
3. Start the dev server:
   ```bash
   npm run dev
   ```
4. Open the browser at `http://localhost:5173`.

---

## Default Seeding Credentials

When the database initializes, it automatically seeds three default roles:
- **Admin Role**: Username: `saran` | Password: `password123`
- **Engineer Role**: Username: `engineer` | Password: `password123`
- **Viewer Role**: Username: `viewer` | Password: `password123`

---

## ER Diagram (Data Model Structure)

```mermaid
erDiagram
    USERS {
        uuid id PK
        string username UNIQUE
        string hashed_password
        string full_name
        string role
        timestamp created_at
    }
    PROJECTS {
        uuid id PK
        string name
        string description
        boolean is_archived
        timestamp created_at
        uuid created_by FK
    }
    DOCUMENTS {
        uuid id PK
        uuid project_id FK
        string title
        string category
        integer latest_version
        timestamp created_at
        uuid created_by FK
    }
    DOCUMENT_VERSIONS {
        uuid id PK
        uuid document_id FK
        integer version_number
        string file_name
        string file_path
        integer file_size
        timestamp uploaded_at
        uuid uploaded_by FK
    }
    DOCUMENT_CHUNKS {
        uuid id PK
        uuid document_version_id FK
        integer chunk_index
        string content
        vector embedding
    }
    TROUBLESHOOTING_RECORDS {
        uuid id PK
        uuid project_id FK
        string title
        string description
        string root_cause
        string resolution
        string equipment_name
        string category
        string severity
        json attachments
        uuid created_by FK
        timestamp created_at
        uuid updated_by FK
        timestamp updated_at
    }
    TROUBLESHOOTING_EMBEDDINGS {
        uuid id PK
        uuid troubleshooting_id FK
        string content
        vector embedding
    }
    AUDIT_LOGS {
        uuid id PK
        uuid user_id FK
        string action
        string details
        timestamp timestamp
        string ip_address
    }

    USERS ||--o{ PROJECTS : "creates"
    PROJECTS ||--o{ DOCUMENTS : "contains"
    DOCUMENTS ||--o{ DOCUMENT_VERSIONS : "has"
    DOCUMENT_VERSIONS ||--o{ DOCUMENT_CHUNKS : "chunks"
    PROJECTS ||--o{ TROUBLESHOOTING_RECORDS : "contains"
    TROUBLESHOOTING_RECORDS ||--|| TROUBLESHOOTING_EMBEDDINGS : "embeds"
    USERS ||--o{ AUDIT_LOGS : "triggers"
```
