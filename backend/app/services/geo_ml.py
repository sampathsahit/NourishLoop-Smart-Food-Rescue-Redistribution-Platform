"""Geolocation (Haversine), priority engine, anomaly rules & experimental demand baseline."""
import math
from datetime import datetime, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.donation import Donation
from app.models.inventory import DistributionRecord
from app.models.verification import VerificationRequest


def haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    r = 6371.0
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlambda = math.radians(lon2 - lon1)
    a = math.sin(dphi / 2) ** 2 + math.cos(phi1) * math.cos(phi2) * math.sin(dlambda / 2) ** 2
    return round(2 * r * math.atan2(math.sqrt(a), math.sqrt(1 - a)), 2)


def classify_priority(pickup_deadline: datetime, storage_condition: str) -> str:
    now = datetime.now(timezone.utc)
    dl = pickup_deadline if pickup_deadline.tzinfo else pickup_deadline.replace(tzinfo=timezone.utc)
    hrs = (dl - now).total_seconds() / 3600
    if hrs <= 0:
        return "EXPIRED"
    if hrs <= 2 or ("Hot" in storage_condition and hrs <= 3):
        return "CRITICAL"
    if hrs <= 6:
        return "URGENT"
    return "NORMAL"


def detect_operational_anomalies(db: Session) -> list[dict]:
    """Explainable rule-based anomaly flags for human Trust & Safety review."""
    findings: list[dict] = []
    flagged_reqs = db.execute(select(VerificationRequest).where(VerificationRequest.suspicious_flag == True)).scalars().all()  # noqa: E712
    for r in flagged_reqs:
        findings.append(
            {
                "kind": "SUSPICIOUS_VERIFICATION",
                "target_id": r.id,
                "reason": r.suspicious_reason or "Flagged during document check.",
                "requires_human_review": True,
            }
        )

    large_donations = db.execute(select(Donation).where(Donation.quantity_kg >= 250)).scalars().all()
    for d in large_donations:
        findings.append(
            {
                "kind": "UNUSUALLY_LARGE_QUANTITY",
                "target_id": d.id,
                "reason": f"{d.quantity_kg} kg single listing — confirm transport capacity.",
                "requires_human_review": True,
            }
        )

    cancelled = db.execute(select(Donation).where(Donation.status == "CANCELLED")).scalars().all()
    counts: dict[str, int] = {}
    for d in cancelled:
        counts[d.donor_user_id] = counts.get(d.donor_user_id, 0) + 1
    for donor_id, cnt in counts.items():
        if cnt >= 3:
            findings.append(
                {
                    "kind": "REPEATED_CANCELLATIONS",
                    "target_id": donor_id,
                    "reason": f"{cnt} cancelled donations recorded.",
                    "requires_human_review": True,
                }
            )
    return findings


def demand_forecast_baseline(db: Session) -> dict:
    """Honest moving-average baseline; explicitly marked experimental until enough real history exists."""
    rows = db.execute(select(DistributionRecord)).scalars().all()
    if len(rows) < 5:
        return {
            "experimental": True,
            "model": "insufficient_history_baseline",
            "records_available": len(rows),
            "min_records_recommended": 30,
            "forecast_next_7_days_kg": None,
            "message": "Collect more confirmed distribution records before enabling regression forecasting.",
        }
    avg_kg = sum(r.total_quantity_kg for r in rows) / len(rows)
    return {
        "experimental": True,
        "model": "simple_moving_average_v1",
        "records_available": len(rows),
        "forecast_next_7_days_kg": round(avg_kg * 7, 1),
        "message": "Experimental baseline estimate based on recorded distributions.",
    }
