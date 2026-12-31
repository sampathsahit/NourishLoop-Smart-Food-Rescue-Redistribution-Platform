from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.permissions import ROLE_ADMIN
from app.database.connection import get_db
from app.dependencies.auth import get_current_user, require_roles
from app.models.auth import User
from app.models.communication import Notification
from app.models.organization import Organization
from app.models.verification import (
    AccountSuspension,
    AdminAuditLog,
    DocumentExpiryRecord,
    VerificationDocument,
    VerificationHistory,
    VerificationRequest,
    VerificationReview,
)
from app.schemas.common import DocumentSubmitRequest, VerificationReviewAction

router = APIRouter(prefix="/verification", tags=["Trust & Safety Verification"])


@router.get("/me")
def my_verification(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    req = db.execute(
        select(VerificationRequest)
        .where(VerificationRequest.user_id == user.id)
        .order_by(VerificationRequest.created_at.desc())
    ).scalars().first()
    if not req:
        return {"status": user.verification_status, "documents": [], "history": []}
    docs = db.execute(select(VerificationDocument).where(VerificationDocument.request_id == req.id)).scalars().all()
    hist = db.execute(
        select(VerificationHistory)
        .where(VerificationHistory.request_id == req.id)
        .order_by(VerificationHistory.created_at.desc())
    ).scalars().all()
    return {
        "request_id": req.id,
        "status": req.status,
        "rejection_reason": req.rejection_reason,
        "next_reverification_at": req.next_reverification_at,
        "documents": [
            {
                "id": d.id,
                "label": d.label,
                "category": d.category,
                "masked_ref": d.masked_ref,
                "original_filename": d.original_filename,
                "status": d.status,
                "duplicate_indicator": d.duplicate_indicator,
                "expires_at": d.expires_at,
            }
            for d in docs
        ],
        "history": [
            {"id": h.id, "from_status": h.from_status, "to_status": h.to_status, "note": h.note, "created_at": h.created_at}
            for h in hist
        ],
    }


@router.post("/documents", status_code=201)
def submit_document(
    payload: DocumentSubmitRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    req = db.execute(
        select(VerificationRequest).where(VerificationRequest.user_id == user.id).order_by(VerificationRequest.created_at.desc())
    ).scalars().first()
    if not req:
        req = VerificationRequest(user_id=user.id, role_scope=user.role.name, status="PENDING", submitted_at=datetime.now(timezone.utc))
        db.add(req)
        db.flush()

    duplicate = (
        db.execute(
            select(VerificationDocument).where(
                VerificationDocument.masked_ref == payload.masked_ref,
                VerificationDocument.request_id != req.id,
            )
        ).scalars().first()
        is not None
    )
    doc = VerificationDocument(
        request_id=req.id,
        label=payload.label,
        category=payload.category,
        masked_ref=payload.masked_ref,
        storage_key=f"private/{user.id}/{payload.original_filename}",
        original_filename=payload.original_filename,
        status="PENDING",
        duplicate_indicator=duplicate,
        expires_at=payload.expires_at,
    )
    db.add(doc)
    db.flush()
    if payload.expires_at:
        db.add(DocumentExpiryRecord(document_id=doc.id, expires_at=payload.expires_at))
    if duplicate:
        req.suspicious_flag = True
        req.suspicious_reason = "Duplicate masked document reference detected — manual review required."
    if req.status in ("NOT_SUBMITTED", "ADDITIONAL_DOCUMENTS_REQUIRED", "REJECTED", "EXPIRED"):
        old = req.status
        req.status = "PENDING"
        user.verification_status = "PENDING"
        db.add(
            VerificationHistory(
                request_id=req.id,
                actor_id=user.id,
                from_status=old,
                to_status="PENDING",
                note=f"Uploaded document: {payload.label}",
            )
        )
    db.commit()
    return {"id": doc.id, "status": doc.status, "duplicate_indicator": duplicate}


@router.get("/admin/requests")
def admin_list_requests(
    status_filter: str | None = Query(default=None, alias="status"),
    role_scope: str | None = Query(default=None),
    _: User = Depends(require_roles(ROLE_ADMIN)),
    db: Session = Depends(get_db),
):
    stmt = select(VerificationRequest).order_by(VerificationRequest.created_at.desc())
    if status_filter:
        stmt = stmt.where(VerificationRequest.status == status_filter)
    if role_scope:
        stmt = stmt.where(VerificationRequest.role_scope == role_scope)
    reqs = db.execute(stmt).scalars().all()
    out = []
    for r in reqs:
        docs = db.execute(select(VerificationDocument).where(VerificationDocument.request_id == r.id)).scalars().all()
        out.append(
            {
                "id": r.id,
                "user_id": r.user_id,
                "organization_id": r.organization_id,
                "role_scope": r.role_scope,
                "status": r.status,
                "suspicious_flag": r.suspicious_flag,
                "suspicious_reason": r.suspicious_reason,
                "rejection_reason": r.rejection_reason,
                "internal_notes": r.internal_notes,
                "documents_count": len(docs),
                "submitted_at": r.submitted_at,
                "reviewed_at": r.reviewed_at,
            }
        )
    return out


@router.post("/admin/requests/{request_id}/review")
def admin_review_request(
    request_id: str,
    payload: VerificationReviewAction,
    admin: User = Depends(require_roles(ROLE_ADMIN)),
    db: Session = Depends(get_db),
):
    if payload.status in ("REJECTED", "ADDITIONAL_DOCUMENTS_REQUIRED", "SUSPENDED") and not (payload.reason or "").strip():
        raise HTTPException(status_code=400, detail="A reason is mandatory for rejection, document requests, or suspension.")

    req = db.get(VerificationRequest, request_id)
    if not req:
        raise HTTPException(status_code=404, detail="Verification request not found.")
    target_user = db.get(User, req.user_id)
    if not target_user:
        raise HTTPException(status_code=404, detail="Applicant user not found.")

    prev = req.status
    req.status = payload.status
    req.rejection_reason = None if payload.status == "VERIFIED" else payload.reason
    req.internal_notes = payload.internal_notes or req.internal_notes
    req.reviewed_at = datetime.now(timezone.utc)
    if payload.status == "VERIFIED":
        days = get_settings().REVERIFICATION_CYCLE_DAYS
        req.next_reverification_at = datetime.now(timezone.utc) + timedelta(days=days)

    target_user.verification_status = payload.status
    target_user.is_suspended = payload.status == "SUSPENDED"
    if req.organization_id:
        org = db.get(Organization, req.organization_id)
        if org:
            org.verification_status = payload.status
            if payload.status == "VERIFIED":
                org.last_verified_at = datetime.now(timezone.utc)

    if payload.status == "SUSPENDED":
        db.add(AccountSuspension(user_id=target_user.id, suspended_by_id=admin.id, reason=payload.reason or "Suspended"))

    db.add(
        VerificationReview(
            request_id=req.id,
            reviewer_id=admin.id,
            decision=payload.status,
            reason=payload.reason,
            internal_notes=payload.internal_notes,
        )
    )
    db.add(
        VerificationHistory(
            request_id=req.id,
            actor_id=admin.id,
            from_status=prev,
            to_status=payload.status,
            note=payload.reason or payload.internal_notes or f"Reviewed to {payload.status}",
        )
    )
    db.add(
        Notification(
            user_id=target_user.id,
            role_target=req.role_scope,
            category="VERIFICATION",
            title=f"Verification update: {payload.status}",
            message=payload.reason or f"Your verification status changed to {payload.status}.",
        )
    )
    db.add(
        AdminAuditLog(
            actor_id=admin.id,
            action=f"VERIFICATION_{payload.status}",
            target_type="verification_request",
            target_id=req.id,
            previous_status=prev,
            new_status=payload.status,
            details=payload.reason or payload.internal_notes,
            severity="critical" if payload.status in ("SUSPENDED", "REJECTED") else "info",
        )
    )
    db.commit()
    return {"id": req.id, "previous_status": prev, "new_status": req.status}


@router.get("/admin/audit-logs")
def admin_audit_logs(_: User = Depends(require_roles(ROLE_ADMIN)), db: Session = Depends(get_db)):
    logs = db.execute(select(AdminAuditLog).order_by(AdminAuditLog.created_at.desc()).limit(100)).scalars().all()
    return [
        {
            "id": l.id,
            "action": l.action,
            "target_type": l.target_type,
            "target_id": l.target_id,
            "previous_status": l.previous_status,
            "new_status": l.new_status,
            "details": l.details,
            "severity": l.severity,
            "created_at": l.created_at,
        }
        for l in logs
    ]


@router.get("/admin/expiry-alerts")
def admin_expiry_alerts(_: User = Depends(require_roles(ROLE_ADMIN)), db: Session = Depends(get_db)):
    cutoff = datetime.now(timezone.utc) + timedelta(days=30)
    recs = db.execute(select(DocumentExpiryRecord).where(DocumentExpiryRecord.expires_at <= cutoff)).scalars().all()
    return [
        {"id": r.id, "document_id": r.document_id, "expires_at": r.expires_at, "is_expired": r.is_expired}
        for r in recs
    ]
