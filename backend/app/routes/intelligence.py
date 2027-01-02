import httpx
from fastapi import APIRouter, Depends, HTTPException, Query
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


OVERPASS_URL = "https://overpass-api.de/api/interpreter"


@router.get("/intelligence/nearby-places")
def nearby_real_places(
    lat: float = Query(..., ge=-90, le=90),
    lon: float = Query(..., ge=-180, le=180),
    kind: str = Query(default="ngo", pattern="^(ngo|donor|all)$"),
    radius_m: int = Query(default=5000, ge=500, le=20000),
):
    """Fetch real nearby NGOs, charitable trusts, food banks, shelters, or food businesses via OpenStreetMap Overpass API."""
    if kind == "ngo":
        clauses = (
            f'node["office"~"ngo|charity|foundation|association"](around:{radius_m},{lat},{lon});'
            f'way["office"~"ngo|charity|foundation|association"](around:{radius_m},{lat},{lon});'
            f'node["amenity"~"social_facility|soup_kitchen|food_bank"](around:{radius_m},{lat},{lon});'
            f'way["amenity"~"social_facility|soup_kitchen|food_bank"](around:{radius_m},{lat},{lon});'
            f'node["social_facility"](around:{radius_m},{lat},{lon});'
        )
    elif kind == "donor":
        clauses = (
            f'node["amenity"~"restaurant|cafe|fast_food"](around:{radius_m},{lat},{lon});'
            f'node["tourism"~"hotel|guest_house"](around:{radius_m},{lat},{lon});'
            f'node["shop"~"bakery|supermarket|greengrocer|farm"](around:{radius_m},{lat},{lon});'
        )
    else:
        clauses = (
            f'node["office"~"ngo|charity|foundation"](around:{radius_m},{lat},{lon});'
            f'node["amenity"~"social_facility|soup_kitchen|food_bank|restaurant"](around:{radius_m},{lat},{lon});'
            f'node["shop"~"bakery|supermarket|greengrocer"](around:{radius_m},{lat},{lon});'
        )

    overpass_query = f"[out:json][timeout:15];({clauses});out center 40;"
    try:
        resp = httpx.post(OVERPASS_URL, data={"data": overpass_query}, timeout=15.0)
        resp.raise_for_status()
        elements = resp.json().get("elements", [])
    except Exception as exc:
        raise HTTPException(
            status_code=502,
            detail=f"Live OpenStreetMap directory temporarily unavailable ({type(exc).__name__}).",
        )

    results = []
    seen: set[str] = set()
    for el in elements:
        tags = el.get("tags") or {}
        name = (tags.get("name") or tags.get("operator") or "").strip()
        if not name:
            continue
        p_lat = el.get("lat") or (el.get("center") or {}).get("lat")
        p_lon = el.get("lon") or (el.get("center") or {}).get("lon")
        if p_lat is None or p_lon is None:
            continue
        dedupe_key = f"{name.lower()}|{round(float(p_lat), 4)}|{round(float(p_lon), 4)}"
        if dedupe_key in seen:
            continue
        seen.add(dedupe_key)
        category = (
            tags.get("office")
            or tags.get("social_facility")
            or tags.get("amenity")
            or tags.get("tourism")
            or tags.get("shop")
            or "organization"
        ).replace("_", " ").title()
        addr_parts = [
            tags.get("addr:housenumber"),
            tags.get("addr:street"),
            tags.get("addr:suburb") or tags.get("addr:neighbourhood"),
            tags.get("addr:city"),
        ]
        address = ", ".join(p for p in addr_parts if p) or tags.get("addr:full") or ""
        dist = haversine_km(lat, lon, float(p_lat), float(p_lon))
        results.append(
            {
                "id": f"osm-{el.get('type', 'n')}-{el.get('id')}",
                "name": name,
                "category": category,
                "address": address,
                "lat": float(p_lat),
                "lon": float(p_lon),
                "distance_km": dist,
                "phone": tags.get("phone") or tags.get("contact:phone"),
                "website": tags.get("website") or tags.get("contact:website"),
                "maps_url": f"https://www.google.com/maps/search/?api=1&query={p_lat},{p_lon}",
                "source": "OpenStreetMap",
                "is_verified_partner": False,
            }
        )

    results.sort(key=lambda r: r["distance_km"])
    return {"count": len(results[:30]), "kind": kind, "radius_m": radius_m, "places": results[:30]}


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
