import uuid
from pathlib import Path

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.permissions import ROLE_ADMIN
from app.database.connection import get_db
from app.dependencies.auth import get_current_user
from app.models.auth import User
from app.models.verification import VerificationDocument, VerificationRequest

router = APIRouter(prefix="/uploads", tags=["Private Document Uploads"])

ALLOWED_EXTENSIONS = {".pdf", ".png", ".jpg", ".jpeg", ".webp"}


@router.post("/verification-document", status_code=201)
async def upload_verification_file(
    label: str = Form(...),
    category: str = Form(...),
    masked_ref: str = Form(...),
    file: UploadFile = File(...),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    settings = get_settings()
    orig_name = Path(file.filename or "document.pdf").name
    ext = Path(orig_name).suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(status_code=400, detail=f"Unsupported file type '{ext}'. Allowed: PDF, PNG, JPG, WEBP.")

    data = await file.read()
    max_bytes = settings.MAX_UPLOAD_SIZE_MB * 1024 * 1024
    if len(data) == 0 or len(data) > max_bytes:
        raise HTTPException(status_code=400, detail=f"File must be between 1 byte and {settings.MAX_UPLOAD_SIZE_MB} MB.")

    safe_key = f"{uuid.uuid4().hex}{ext}"
    user_dir = settings.upload_path / user.id
    user_dir.mkdir(parents=True, exist_ok=True)
    target_path = (user_dir / safe_key).resolve()
    if not str(target_path).startswith(str(settings.upload_path.resolve())):
        raise HTTPException(status_code=400, detail="Invalid upload path.")

    target_path.write_bytes(data)

    req = (
        db.query(VerificationRequest)
        .filter(VerificationRequest.user_id == user.id)
        .order_by(VerificationRequest.created_at.desc())
        .first()
    )
    if not req:
        req = VerificationRequest(user_id=user.id, role_scope=user.role.name, status="PENDING")
        db.add(req)
        db.flush()

    doc = VerificationDocument(
        request_id=req.id,
        label=label,
        category=category,
        masked_ref=masked_ref,
        storage_key=f"{user.id}/{safe_key}",
        original_filename=orig_name,
        status="PENDING",
    )
    db.add(doc)
    db.commit()
    db.refresh(doc)
    return {
        "id": doc.id,
        "label": doc.label,
        "masked_ref": doc.masked_ref,
        "original_filename": doc.original_filename,
        "status": doc.status,
    }


@router.get("/verification-document/{doc_id}")
def download_verification_file(
    doc_id: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    doc = db.get(VerificationDocument, doc_id)
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found.")
    req = db.get(VerificationRequest, doc.request_id)
    if not req:
        raise HTTPException(status_code=404, detail="Verification request not found.")
    if user.role.name != ROLE_ADMIN and req.user_id != user.id:
        raise HTTPException(status_code=403, detail="Not authorized to access this private document.")

    settings = get_settings()
    file_path = (settings.upload_path / doc.storage_key).resolve()
    if not str(file_path).startswith(str(settings.upload_path.resolve())) or not file_path.exists():
        raise HTTPException(status_code=404, detail="Stored file not available.")
    return FileResponse(path=file_path, filename=doc.original_filename)
