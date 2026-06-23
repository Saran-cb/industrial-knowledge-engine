import io
import logging
from PIL import Image
import PyPDF2
import docx
import openpyxl
import pptx
import pytesseract

logger = logging.getLogger(__name__)

def parse_pdf(file_bytes: bytes) -> str:
    text = ""
    try:
        pdf_reader = PyPDF2.PdfReader(io.BytesIO(file_bytes))
        for page in pdf_reader.pages:
            page_text = page.extract_text()
            if page_text:
                text += page_text + "\n"
    except Exception as e:
        logger.error(f"Error parsing PDF: {e}")
    return text

def parse_docx(file_bytes: bytes) -> str:
    text = ""
    try:
        doc = docx.Document(io.BytesIO(file_bytes))
        for para in doc.paragraphs:
            if para.text:
                text += para.text + "\n"
    except Exception as e:
        logger.error(f"Error parsing Word: {e}")
    return text

def parse_pptx(file_bytes: bytes) -> str:
    text = ""
    try:
        prs = pptx.Presentation(io.BytesIO(file_bytes))
        for slide in prs.slides:
            for shape in slide.shapes:
                if hasattr(shape, "text") and shape.text:
                    text += shape.text + "\n"
    except Exception as e:
        logger.error(f"Error parsing PPTX: {e}")
    return text

def parse_xlsx(file_bytes: bytes) -> str:
    text = ""
    try:
        wb = openpyxl.load_workbook(io.BytesIO(file_bytes), data_only=True)
        for sheet in wb.worksheets:
            text += f"Sheet: {sheet.title}\n"
            for row in sheet.iter_rows(values_only=True):
                if any(cell is not None for cell in row):
                    row_str = " | ".join([str(cell) if cell is not None else "" for cell in row])
                    text += row_str + "\n"
    except Exception as e:
        logger.error(f"Error parsing Excel: {e}")
    return text

def parse_image(file_bytes: bytes) -> str:
    text = ""
    try:
        img = Image.open(io.BytesIO(file_bytes))
        text = pytesseract.image_to_string(img)
    except Exception as e:
        logger.warning(f"Tesseract OCR failed (Tesseract may not be installed): {e}")
        text = "[OCR failed: Tesseract is either not installed or image format is unreadable]"
    return text

import zipfile
import tempfile
import os
import shutil

def parse_rar(file_bytes: bytes) -> str:
    text = ""
    try:
        import aspose.zip as az
    except ImportError as e:
        logger.error(f"aspose-zip is not installed or import failed: {e}")
        return "[RAR extraction failed: aspose-zip library not installed or not working]"
        
    try:
        with tempfile.TemporaryDirectory() as temp_dir:
            temp_rar_path = os.path.join(temp_dir, "archive.rar")
            with open(temp_rar_path, "wb") as f:
                f.write(file_bytes)
            
            extract_dir = os.path.join(temp_dir, "extracted")
            os.makedirs(extract_dir, exist_ok=True)
            
            with az.rar.RarArchive(temp_rar_path) as archive:
                archive.extract_to_directory(extract_dir)
                
            # Now walk through the extracted files recursively
            for root, dirs, files in os.walk(extract_dir):
                for file in files:
                    if file.startswith(".") or "__MACOSX" in root:
                        continue
                    file_path = os.path.join(root, file)
                    rel_path = os.path.relpath(file_path, extract_dir)
                    try:
                        with open(file_path, "rb") as f:
                            inner_bytes = f.read()
                        inner_text = extract_text_from_document(inner_bytes, file)
                        if inner_text.strip():
                            text += f"\n--- File in RAR: {rel_path} ---\n{inner_text}\n"
                    except Exception as inner_e:
                        logger.error(f"Error parsing rar item {rel_path}: {inner_e}")
    except Exception as e:
        logger.error(f"Error parsing RAR file: {e}")
        return f"[Error parsing RAR: {e}]"
    return text

def parse_zip(file_bytes: bytes) -> str:
    text = ""
    try:
        with zipfile.ZipFile(io.BytesIO(file_bytes)) as z:
            for file_info in z.infolist():
                # Skip directories and macosx/hidden files
                if file_info.is_dir() or "__MACOSX" in file_info.filename or file_info.filename.split("/")[-1].startswith("."):
                    continue
                try:
                    with z.open(file_info) as f:
                        inner_bytes = f.read()
                    inner_text = extract_text_from_document(inner_bytes, file_info.filename)
                    if inner_text.strip():
                        text += f"\n--- File in ZIP: {file_info.filename} ---\n{inner_text}\n"
                except Exception as inner_e:
                    logger.error(f"Error parsing zip item {file_info.filename}: {inner_e}")
    except Exception as e:
        logger.error(f"Error parsing ZIP file: {e}")
    return text

def extract_text_from_document(file_bytes: bytes, filename: str) -> str:
    ext = filename.split(".")[-1].lower()
    
    if ext == "pdf":
        return parse_pdf(file_bytes)
    elif ext in ["doc", "docx"]:
        return parse_docx(file_bytes)
    elif ext in ["xls", "xlsx"]:
        return parse_xlsx(file_bytes)
    elif ext in ["ppt", "pptx"]:
        return parse_pptx(file_bytes)
    elif ext in ["png", "jpg", "jpeg", "tiff", "bmp", "gif"]:
        return parse_image(file_bytes)
    elif ext == "zip":
        return parse_zip(file_bytes)
    elif ext == "rar":
        return parse_rar(file_bytes)
    elif ext in ["txt", "csv", "log"]:
        try:
            return file_bytes.decode("utf-8", errors="ignore")
        except Exception:
            return ""
    else:
        logger.warning(f"Unsupported file extension for parsing: {ext}")
        return f"[Unparsed file format: {ext}]"

def chunk_text(text: str, chunk_size: int = 500, chunk_overlap: int = 100) -> list[str]:
    """
    Split text into chunks of clean sizes with overlap.
    Preserves line structure and prepends headers for spreadsheet data.
    """
    if "|" in text and "\n" in text:
        lines = [line.strip() for line in text.split("\n") if line.strip()]
        if not lines:
            return []
        
        # Identify sheet header
        header = lines[0]
        # If the first line is "Sheet: SheetName", look for actual header in the next line
        if header.startswith("Sheet:") and len(lines) > 1:
            header = lines[0] + "\n" + lines[1]
            start_idx = 2
        else:
            start_idx = 1
            
        chunks = []
        # Group rows together (e.g. 12 rows per chunk)
        group_size = 12
        overlap = 3
        
        i = start_idx
        while i < len(lines):
            group_lines = lines[i:i + group_size]
            # Prepend header to each chunk
            chunk_content = header + "\n" + "\n".join(group_lines)
            chunks.append(chunk_content)
            i += group_size - overlap
            
        if not chunks:
            chunks.append("\n".join(lines))
        return chunks
        
    words = text.split()
    if not words:
        return []
        
    chunks = []
    i = 0
    while i < len(words):
        chunk_words = words[i:i + chunk_size]
        chunks.append(" ".join(chunk_words))
        i += chunk_size - chunk_overlap
        
    return chunks
