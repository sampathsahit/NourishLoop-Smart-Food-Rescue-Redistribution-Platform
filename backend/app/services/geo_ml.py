"""Geolocation (Haversine), priority engine, sklearn anomaly & demand forecasting."""
import math
from datetime import datetime, timezone

import numpy as np
import pandas as pd
from sklearn.ensemble import IsolationForest
from sklearn.linear_model import LinearRegression
from sklearn.metrics import mean_absolute_error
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
    """Combines explainable rules with optional IsolationForest when enough donations exist."""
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

    donations = db.execute(select(Donation)).scalars().all()
    for d in donations:
        if d.quantity_kg >= 250:
            findings.append(
                {
                    "kind": "UNUSUALLY_LARGE_QUANTITY",
                    "target_id": d.id,
                    "reason": f"{d.quantity_kg} kg single listing — confirm transport capacity.",
                    "requires_human_review": True,
                }
            )

    # IsolationForest quantity outlier detection when sample size allows
    if len(donations) >= 10:
        arr = np.array([[float(d.quantity_kg), float(d.estimated_servings)] for d in donations])
        iso = IsolationForest(contamination=0.1, random_state=42)
        preds = iso.fit_predict(arr)
        for d, pred in zip(donations, preds):
            if pred == -1:
                findings.append(
                    {
                        "kind": "ML_QUANTITY_OUTLIER",
                        "target_id": d.id,
                        "reason": f"IsolationForest flagged {d.quantity_kg} kg / {d.estimated_servings} servings for review.",
                        "requires_human_review": True,
                    }
                )

    cancelled = [d for d in donations if d.status == "CANCELLED"]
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
    """Uses Pandas + scikit-learn LinearRegression with time-aware split when >= 10 records exist."""
    rows = db.execute(select(DistributionRecord).order_by(DistributionRecord.distributed_at.asc())).scalars().all()
    if len(rows) < 10:
        return {
            "experimental": True,
            "model": "insufficient_history_baseline",
            "records_available": len(rows),
            "min_records_recommended": 10,
            "forecast_next_7_days_kg": None,
            "mae": None,
            "message": "Collect at least 10 confirmed distribution records to train the LinearRegression forecaster.",
        }

    df = pd.DataFrame(
        [{"idx": i, "kg": float(r.total_quantity_kg)} for i, r in enumerate(rows)]
    )
    split = max(2, int(len(df) * 0.8))
    train_x, train_y = df[["idx"]].iloc[:split], df["kg"].iloc[:split]
    test_x, test_y = df[["idx"]].iloc[split:], df["kg"].iloc[split:]

    model = LinearRegression()
    model.fit(train_x, train_y)
    mae = float(mean_absolute_error(test_y, model.predict(test_x))) if len(test_x) > 0 else 0.0

    future_idx = pd.DataFrame({"idx": list(range(len(df), len(df) + 7))})
    preds = np.maximum(0.0, model.predict(future_idx))
    return {
        "experimental": True,
        "model": "sklearn_linear_regression_v1",
        "records_available": len(rows),
        "mae": round(mae, 2),
        "forecast_next_7_days_kg": round(float(preds.sum()), 1),
        "message": "Time-aware LinearRegression estimate; re-evaluate as more distribution history arrives.",
    }
