import os
import logging
import shutil
from pathlib import Path
import boto3
from botocore.client import Config
from app.core.config import settings

logger = logging.getLogger(__name__)

# Fallback local uploads folder
LOCAL_UPLOAD_DIR = Path("/tmp/industrial_uploads") if os.name != "nt" else Path("./backup_file")
LOCAL_UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

class StorageService:
    def __init__(self):
        self.use_local_fallback = False
        self.s3_client = None
        
        try:
            # Configure S3 client for MinIO
            self.s3_client = boto3.client(
                "s3",
                endpoint_url=f"http://{settings.MINIO_ENDPOINT}" if not settings.MINIO_ENDPOINT.startswith("http") else settings.MINIO_ENDPOINT,
                aws_access_key_id=settings.MINIO_ACCESS_KEY,
                aws_secret_access_key=settings.MINIO_SECRET_KEY,
                config=Config(
                    signature_version="s3v4",
                    connect_timeout=1,
                    read_timeout=1,
                    retries={"max_attempts": 0}
                ),
                region_name="us-east-1"
            )
            
            # Verify and create bucket if not exist
            try:
                self.s3_client.head_bucket(Bucket=settings.MINIO_BUCKET_NAME)
            except Exception:
                self.s3_client.create_bucket(Bucket=settings.MINIO_BUCKET_NAME)
                logger.info(f"Created bucket {settings.MINIO_BUCKET_NAME} in MinIO")
                
        except Exception as e:
            logger.error(f"Failed to initialize MinIO storage. Falling back to local storage: {e}")
            self.use_local_fallback = True

    def upload_file(self, file_content: bytes, destination_path: str) -> str:
        """
        Uploads file to MinIO or fallback local storage.
        Returns the destination key/path.
        """
        if self.use_local_fallback or not self.s3_client:
            # Save locally
            dest_file = LOCAL_UPLOAD_DIR / destination_path
            dest_file.parent.mkdir(parents=True, exist_ok=True)
            with open(dest_file, "wb") as f:
                f.write(file_content)
            logger.info(f"Saved file locally: {dest_file}")
            return f"local://{destination_path}"
        
        try:
            self.s3_client.put_object(
                Bucket=settings.MINIO_BUCKET_NAME,
                Key=destination_path,
                Body=file_content
            )
            logger.info(f"Uploaded file to MinIO: {destination_path}")
            return destination_path
        except Exception as e:
            logger.error(f"MinIO upload error: {e}. Falling back to local storage.")
            # Fall back
            dest_file = LOCAL_UPLOAD_DIR / destination_path
            dest_file.parent.mkdir(parents=True, exist_ok=True)
            with open(dest_file, "wb") as f:
                f.write(file_content)
            return f"local://{destination_path}"

    def download_file(self, file_path: str) -> bytes:
        """
        Downloads file from MinIO or local storage.
        """
        if file_path.startswith("local://"):
            local_rel_path = file_path.replace("local://", "")
            dest_file = LOCAL_UPLOAD_DIR / local_rel_path
            with open(dest_file, "rb") as f:
                return f.read()
                
        if self.use_local_fallback or not self.s3_client:
            dest_file = LOCAL_UPLOAD_DIR / file_path
            with open(dest_file, "rb") as f:
                return f.read()
                
        try:
            response = self.s3_client.get_object(Bucket=settings.MINIO_BUCKET_NAME, Key=file_path)
            return response["Body"].read()
        except Exception as e:
            logger.error(f"Failed to read from MinIO: {e}. Trying local fallback.")
            dest_file = LOCAL_UPLOAD_DIR / file_path
            if dest_file.exists():
                with open(dest_file, "rb") as f:
                    return f.read()
            raise HTTPException(status_code=404, detail="File not found in storage.")

storage_service = StorageService()
