from fastapi import APIRouter, Depends, Query
from fastapi.responses import PlainTextResponse
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.permissions import ROLE_ADMIN
from app.database.connection import get_db
from app.dependencies.auth import get_current_user, require_roles
from app.models.auth import User
from app.models.donation import Donation
from app.models.verification import AdminAuditLog
from app.services.geo_ml import (
    classify_priority,
    demand_forecast_baseline,
    detect_operational_anomalies,
    haversine_km,
)
from app.services.jobs import run_all_maintenance_jobs

router = APIRouter(tags=["Intelligence, Jobs & Reports"])


@router.get("/intelligence/distance")
def compute_distance(
    lat1: float = Query(..., ge=-90, le=90),
    lon1: float = Query(..., ge=-180, le=180),
    lat2: float = Query(..., ge=-90, le=90),
    lon2: float = Query(..., ge=-180, le=180),
):
    return {"distance_km": haversine_km(lat1, lon1, lat2, lon2), "method": "haversine"}


@router.get("/intelligence/priority")
def priority_queue(_: User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = db.execute(select(Donation).where(Donation.status == "POSTED")).scalars().all()
    ranked = [
        {
            "id": d.id,
            "reference_code": d.reference_code,
            "title": d.title,
            "quantity_kg": d.available_quantity_kg,
            "priority": classify_priority(d.pickup_deadline, d.storage_condition),
            "pickup_deadline": d.pickup_deadline,
        }
        for d in rows
    ]
    order = {"CRITICAL": 0, "URGENT": 1, "NORMAL": 2, "EXPIRED": 3}
    ranked.sort(key=lambda x: order.get(x["priority"], 4))
    return ranked


@router.get("/intelligence/anomalies")
def admin_anomalies(_: User = Depends(require_roles(ROLE_ADMIN)), db: Session = Depends(get_db)):
    return detect_operational_anomalies(db)


@router.get("/intelligence/forecast")
def admin_forecast(_: User = Depends(require_roles(ROLE_ADMIN)), db: Session = Depends(get_db)):
    return demand_forecast_baseline(db)


@router.post("/admin/jobs/run")
def admin_run_jobs(_: User = Depends(require_roles(ROLE_ADMIN)), db: Session = Depends(get_db)):
    return run_all_maintenance_jobs(db)


@router.get("/admin/reports/donations.csv", response_class=PlainTextResponse)
def export_donations_csv(_: User = Depends(require_roles(ROLE_ADMIN)), db: Session = Depends(get_db)):
    rows = db.execute(select(Donation).order_by(Donation.created_at.desc())).scalars().all()
    lines = ["reference_code,title,quantity_kg,estimated_servings,status,flagged_for_review"]
    for d in rows:
        title = d.title.replace('"', '""')
        lines.append(f'{d.reference_code},"{title}",{d.quantity_kg},{d.estimated_servings},{d.status},{d.flagged_for_review}')
    return PlainTextResponse(
        content="\n".join(lines),
        media_type="text/csv",
        headers={"Content-Disposition": 'attachment; filename="nourishloop-donations.csv"'},
    )


@router.get("/admin/reports/audit-logs.csv", response_class=PlainTextResponse)
def export_audit_logs_csv(_: User = Depends(require_roles(ROLE_ADMIN)), db: Session = Depends(get_db)):
    rows = db.execute(select(AdminAuditLog).order_by(AdminAuditLog.created_at.desc()).limit(500)).scalars().all()
    lines = ["id,timestamp,action,target_type,target_id,severity"]
    for r in rows:
        lines.append(f"{r.id},{r.created_at.isoformat()},{r.action},{r.target_type},{r.target_id},{r.severity}")
    return PlainTextResponse(
        content="\n".join(lines),
        media_type="text/csv",
        headers={"Content-Disposition": 'attachment; filename="nourishloop-audit-logs.csv"'},
    )
