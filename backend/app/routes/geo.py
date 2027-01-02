"""Geospatial APIs: organization location management, nearby verified NGOs,
explainable matching (30/25/20/15/10% rule-based model), cached OSRM routing,
and admin geospatial operations overview.
"""
from datetime import datetime, timezone

import httpx
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.permissions import ROLE_ADMIN, ROLE_DONOR, ROLE_RECEIVER
from app.database.connection import get_db
from app.dependencies.auth import get_current_user, require_roles
from app.models.auth import User
from app.models.delivery import DeliveryAssignment, DeliveryLocation, DeliveryPartner
from app.models.donation import Donation, FoodCategory, PickupLocation
from app.models.matching import FoodRequest, MatchingRecord
from app.models.organization import Organization, OrganizationAddress, OrganizationMember
from app.services.geo_ml import classify_priority, haversine_km
from app.services.redis_service import (
    geo_add_location,
    get_cached_json,
    get_live_driver_location,
    set_cached_json,
)

router = APIRouter(tags=["Geolocation & Matching"])

OSRM_ROUTE_URL = "https://router.project-osrm.org/route/v1/driving"
NGO_GEO_INDEX = "nl:geo:ngos"
DONOR_GEO_INDEX = "nl:geo:donors"
ALGO_VERSION = "geo-match-v2"


class OrgLocationUpdateRequest(BaseModel):
    street_address: str = Field(min_length=3, max_length=255)
    city: str = Field(min_length=2, max_length=100)
    state: str = Field(min_length=2, max_length=100)
    pin_code: str = Field(min_length=4, max_length=20)
    latitude: float = Field(ge=-90, le=90)
    longitude: float = Field(ge=-180, le=180)
    operating_hours: str | None = Field(default=None, max_length=120)
    label: str = Field(default="Headquarters", max_length=80)


def _get_user_org_and_addr(db: Session, user: User) -> tuple[Organization | None, OrganizationAddress | None]:
    member = db.execute(select(OrganizationMember).where(OrganizationMember.user_id == user.id)).scalars().first()
    if not member:
        return None, None
    org = db.get(Organization, member.organization_id)
    if not org:
        return None, None
    addr = db.execute(
        select(OrganizationAddress)
        .where(OrganizationAddress.organization_id == org.id)
        .order_by(OrganizationAddress.is_default.desc())
    ).scalars().first()
    return org, addr


@router.get("/geo/my-location")
def get_my_location(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    org, addr = _get_user_org_and_addr(db, user)
    if not org:
        return {
            "has_organization": False,
            "city": user.profile.city if user.profile else None,
            "state": user.profile.state if user.profile else None,
            "street_address": user.profile.address if user.profile else None,
            "pin_code": user.profile.pin_code if user.profile else None,
            "latitude": None,
            "longitude": None,
        }
    return {
        "has_organization": True,
        "organization_id": org.id,
        "organization_name": org.name,
        "role_scope": org.role_scope,
        "operating_hours": org.operating_hours,
        "street_address": addr.street_address if addr else None,
        "city": addr.city if addr else None,
        "state": addr.state if addr else None,
        "pin_code": addr.pin_code if addr else None,
        "latitude": addr.latitude if addr else None,
        "longitude": addr.longitude if addr else None,
        "updated_at": addr.updated_at if addr else None,
    }


@router.put("/geo/my-location")
def update_my_location(
    payload: OrgLocationUpdateRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    org, addr = _get_user_org_and_addr(db, user)
    if not org:
        org = Organization(
            name=user.profile.full_name if user.profile else user.email,
            role_scope=user.role.name if user.role.name in (ROLE_DONOR, ROLE_RECEIVER) else ROLE_DONOR,
            contact_email=user.email,
            contact_phone=user.phone,
            verification_status=user.verification_status,
        )
        db.add(org)
        db.flush()
        db.add(OrganizationMember(organization_id=org.id, user_id=user.id, member_role="owner", is_primary=True))

    if payload.operating_hours is not None:
        org.operating_hours = payload.operating_hours

    if addr:
        addr.label = payload.label
        addr.street_address = payload.street_address
        addr.city = payload.city
        addr.state = payload.state
        addr.pin_code = payload.pin_code
        addr.latitude = payload.latitude
        addr.longitude = payload.longitude
    else:
        addr = OrganizationAddress(
            organization_id=org.id,
            label=payload.label,
            street_address=payload.street_address,
            city=payload.city,
            state=payload.state,
            pin_code=payload.pin_code,
            latitude=payload.latitude,
            longitude=payload.longitude,
            is_default=True,
        )
        db.add(addr)

    if user.profile:
        user.profile.address = payload.street_address
        user.profile.city = payload.city
        user.profile.state = payload.state
        user.profile.pin_code = payload.pin_code

    db.commit()
    db.refresh(addr)

    # Index in Redis GEO (cache only — MySQL remains source of truth)
    geo_key = NGO_GEO_INDEX if org.role_scope == ROLE_RECEIVER else DONOR_GEO_INDEX
    geo_add_location(geo_key, org.id, payload.latitude, payload.longitude)

    return {
        "organization_id": org.id,
        "latitude": addr.latitude,
        "longitude": addr.longitude,
        "city": addr.city,
        "street_address": addr.street_address,
        "updated_at": addr.updated_at,
        "redis_geo_indexed": True,
    }


def _score_ngo(
    org: Organization,
    distance_km: float | None,
    required_qty_kg: float,
    category_id: int | None,
    open_requests: list[FoodRequest],
    dietary_tags: list[str],
    needs_refrigeration: bool,
    urgency_level: str,
) -> tuple[float, list[str]]:
    """Configurable weighted explainable matching score:
    30% Food requirement compatibility
    25% Geographic proximity
    20% Pickup & delivery urgency
    15% Storage & refrigeration compatibility
    10% Historical reliability baseline
    """
    reasons: list[str] = []
    # 1. Food requirement compatibility (0..30)
    req_score = 12.0
    matching_reqs = [r for r in open_requests if (category_id is None or r.category_id == category_id)]
    if matching_reqs:
        req_score = 30.0
        reasons.append(f"Actively requests this food category ({len(matching_reqs)} open request(s))")
    elif org.daily_requirement_kg >= required_qty_kg > 0:
        req_score = 22.0
        reasons.append(f"Daily need ({org.daily_requirement_kg} kg) accommodates this donation")

    # 2. Geographic proximity (0..25)
    if distance_km is None:
        dist_score = 10.0
    elif distance_km <= 3:
        dist_score = 25.0
        reasons.append(f"Located {distance_km} km away (very close)")
    elif distance_km <= 8:
        dist_score = 19.0
        reasons.append(f"Located {distance_km} km away")
    elif distance_km <= 15:
        dist_score = 12.0
        reasons.append(f"Located {distance_km} km away")
    else:
        dist_score = 5.0

    # 3. Urgency (0..20)
    urgent_req = any(r.urgency in ("URGENT", "CRITICAL") for r in open_requests)
    if urgency_level in ("CRITICAL", "URGENT") or urgent_req:
        urg_score = 20.0
        reasons.append("Urgent food need aligns with rescue priority")
    else:
        urg_score = 12.0

    # 4. Storage & refrigeration compatibility (0..15)
    storage_score = 8.0
    if needs_refrigeration:
        if org.refrigeration_available:
            storage_score = 15.0
            reasons.append("Refrigeration available for cold-chain storage")
        else:
            storage_score = 0.0
    elif org.storage_available:
        storage_score = 15.0
        reasons.append("Available storage capacity confirmed")

    # 5. Dietary bonus + historical reliability baseline (0..10)
    rel_score = 8.0 if org.verification_status == "VERIFIED" else 3.0
    if dietary_tags and org.dietary_preferences:
        lower_prefs = {str(x).lower() for x in org.dietary_preferences}
        if any(str(t).lower() in lower_prefs for t in dietary_tags):
            rel_score = 10.0
            reasons.append("Dietary preferences match donation tags")

    total = round(min(100.0, req_score + dist_score + urg_score + storage_score + rel_score), 1)
    if not reasons:
        reasons.append("Verified NGO eligible to receive surplus donations")
    return total, reasons


@router.get("/geo/nearby-ngos")
def list_nearby_verified_ngos(
    lat: float | None = Query(default=None, ge=-90, le=90),
    lon: float | None = Query(default=None, ge=-180, le=180),
    radius_km: float = Query(default=25.0, ge=0.5, le=200.0),
    city: str | None = Query(default=None),
    refrigeration_only: bool = Query(default=False),
    urgent_only: bool = Query(default=False),
    user: User = Depends(require_roles(ROLE_DONOR, ROLE_ADMIN)),
    db: Session = Depends(get_db),
):
    """Returns verified NGOs ranked by distance and explainable matching score."""
    if lat is None or lon is None:
        _, my_addr = _get_user_org_and_addr(db, user)
        if my_addr and my_addr.latitude is not None and my_addr.longitude is not None:
            lat, lon = my_addr.latitude, my_addr.longitude

    orgs = db.execute(
        select(Organization).where(
            Organization.role_scope == ROLE_RECEIVER,
            Organization.verification_status == "VERIFIED",
        )
    ).scalars().all()

    results = []
    for org in orgs:
        addr = db.execute(
            select(OrganizationAddress)
            .where(OrganizationAddress.organization_id == org.id)
            .order_by(OrganizationAddress.is_default.desc())
        ).scalars().first()
        if city and addr and addr.city.lower() != city.lower():
            continue
        if refrigeration_only and not org.refrigeration_available:
            continue

        dist = None
        if lat is not None and lon is not None and addr and addr.latitude is not None and addr.longitude is not None:
            dist = haversine_km(lat, lon, addr.latitude, addr.longitude)
            if dist > radius_km:
                continue

        members = db.execute(select(OrganizationMember).where(OrganizationMember.organization_id == org.id)).scalars().all()
        user_ids = [m.user_id for m in members]
        open_reqs = (
            db.execute(select(FoodRequest).where(FoodRequest.receiver_user_id.in_(user_ids), FoodRequest.status == "OPEN")).scalars().all()
            if user_ids
            else []
        )
        has_urgent = any(r.urgency in ("URGENT", "CRITICAL") for r in open_reqs)
        if urgent_only and not has_urgent:
            continue

        score, reasons = _score_ngo(
            org=org,
            distance_km=dist,
            required_qty_kg=0,
            category_id=None,
            open_requests=open_reqs,
            dietary_tags=[],
            needs_refrigeration=False,
            urgency_level="URGENT" if has_urgent else "NORMAL",
        )
        results.append(
            {
                "id": org.id,
                "name": org.name,
                "verification_status": org.verification_status,
                "city": addr.city if addr else None,
                "address": addr.street_address if addr else None,
                "latitude": addr.latitude if addr else None,
                "longitude": addr.longitude if addr else None,
                "distance_km": dist,
                "beneficiaries_served": org.beneficiaries_served,
                "daily_requirement_kg": org.daily_requirement_kg,
                "max_capacity_kg": org.max_capacity_kg,
                "storage_available": org.storage_available,
                "refrigeration_available": org.refrigeration_available,
                "dietary_preferences": org.dietary_preferences or [],
                "operating_hours": org.operating_hours,
                "open_requests_count": len(open_reqs),
                "has_urgent_request": has_urgent,
                "compatibility_score": score,
                "matching_reasons": reasons,
                "algorithm_version": ALGO_VERSION,
            }
        )
    results.sort(key=lambda r: (-r["compatibility_score"], r["distance_km"] if r["distance_km"] is not None else 9999))
    return {"count": len(results), "center": {"lat": lat, "lon": lon}, "ngos": results}


@router.get("/geo/match-ngos/{donation_id}")
def match_ngos_for_donation(
    donation_id: str,
    user: User = Depends(require_roles(ROLE_DONOR, ROLE_ADMIN)),
    db: Session = Depends(get_db),
):
    donation = db.get(Donation, donation_id)
    if not donation:
        raise HTTPException(status_code=404, detail="Donation not found.")
    if user.role.name == ROLE_DONOR and donation.donor_user_id != user.id:
        raise HTTPException(status_code=403, detail="Not permitted to match NGOs for another donor's listing.")

    loc = db.get(PickupLocation, donation.pickup_location_id) if donation.pickup_location_id else None
    lat, lon = (loc.latitude, loc.longitude) if loc else (None, None)
    needs_fridge = "chilled" in donation.storage_condition.lower() or "frozen" in donation.storage_condition.lower()
    urgency = classify_priority(donation.pickup_deadline, donation.storage_condition)

    orgs = db.execute(
        select(Organization).where(
            Organization.role_scope == ROLE_RECEIVER,
            Organization.verification_status == "VERIFIED",
        )
    ).scalars().all()

    matches = []
    for org in orgs:
        if needs_fridge and not org.refrigeration_available:
            continue  # Mandatory safety filter: cold-chain donations require refrigeration
        if org.max_capacity_kg > 0 and donation.available_quantity_kg > org.max_capacity_kg:
            continue

        addr = db.execute(
            select(OrganizationAddress)
            .where(OrganizationAddress.organization_id == org.id)
            .order_by(OrganizationAddress.is_default.desc())
        ).scalars().first()
        dist = haversine_km(lat, lon, addr.latitude, addr.longitude) if (lat is not None and lon is not None and addr and addr.latitude is not None and addr.longitude is not None) else None

        members = db.execute(select(OrganizationMember).where(OrganizationMember.organization_id == org.id)).scalars().all()
        user_ids = [m.user_id for m in members]
        open_reqs = (
            db.execute(select(FoodRequest).where(FoodRequest.receiver_user_id.in_(user_ids), FoodRequest.status == "OPEN")).scalars().all()
            if user_ids
            else []
        )
        score, reasons = _score_ngo(
            org=org,
            distance_km=dist,
            required_qty_kg=donation.available_quantity_kg,
            category_id=donation.category_id,
            open_requests=open_reqs,
            dietary_tags=list(donation.dietary_tags or []),
            needs_refrigeration=needs_fridge,
            urgency_level=urgency,
        )
        if user_ids:
            db.add(
                MatchingRecord(
                    donation_id=donation.id,
                    receiver_user_id=user_ids[0],
                    score=score,
                    reasons=reasons,
                    algorithm_version=ALGO_VERSION,
                )
            )
        matches.append(
            {
                "organization_id": org.id,
                "name": org.name,
                "city": addr.city if addr else None,
                "distance_km": dist,
                "score": score,
                "reasons": reasons,
                "algorithm_version": ALGO_VERSION,
            }
        )
    db.commit()
    matches.sort(key=lambda m: -m["score"])
    return {"donation_id": donation.id, "urgency": urgency, "matches": matches[:20]}


@router.get("/geo/route")
def get_cached_route(
    from_lat: float = Query(..., ge=-90, le=90),
    from_lon: float = Query(..., ge=-180, le=180),
    to_lat: float = Query(..., ge=-90, le=90),
    to_lon: float = Query(..., ge=-180, le=180),
):
    """OSRM road route with Redis cache (5 min TTL) and Haversine fallback."""
    cache_key = f"nl:route:{round(from_lat, 3)}:{round(from_lon, 3)}:{round(to_lat, 3)}:{round(to_lon, 3)}"
    cached = get_cached_json(cache_key)
    if cached:
        return {**cached, "cached": True}

    url = f"{OSRM_ROUTE_URL}/{from_lon},{from_lat};{to_lon},{to_lat}?overview=full&geometries=geojson"
    try:
        resp = httpx.get(url, timeout=8.0)
        resp.raise_for_status()
        route = (resp.json().get("routes") or [None])[0]
        if route:
            coords = [[c[1], c[0]] for c in route["geometry"]["coordinates"]]
            result = {
                "provider": "osrm",
                "distance_km": round(float(route["distance"]) / 1000.0, 2),
                "duration_minutes": max(1, round(float(route["duration"]) / 60.0)),
                "coordinates": coords,
            }
            set_cached_json(cache_key, result, ttl_seconds=300)
            return {**result, "cached": False}
    except Exception:
        pass

    straight = haversine_km(from_lat, from_lon, to_lat, to_lon)
    return {
        "provider": "haversine_fallback",
        "distance_km": straight,
        "duration_minutes": max(2, round(straight * 3.5)),
        "coordinates": [[from_lat, from_lon], [to_lat, to_lon]],
        "cached": False,
    }


@router.get("/admin/geospatial")
def admin_geospatial_overview(
    city: str | None = Query(default=None),
    _: User = Depends(require_roles(ROLE_ADMIN)),
    db: Session = Depends(get_db),
):
    """Authorized admin geospatial operations snapshot."""
    org_rows = db.execute(select(Organization)).scalars().all()
    organizations = []
    for org in org_rows:
        addr = db.execute(
            select(OrganizationAddress)
            .where(OrganizationAddress.organization_id == org.id)
            .order_by(OrganizationAddress.is_default.desc())
        ).scalars().first()
        if not addr or addr.latitude is None or addr.longitude is None:
            continue
        if city and addr.city.lower() != city.lower():
            continue
        organizations.append(
            {
                "id": org.id,
                "name": org.name,
                "role_scope": org.role_scope,
                "verification_status": org.verification_status,
                "city": addr.city,
                "latitude": addr.latitude,
                "longitude": addr.longitude,
            }
        )

    active_assignments = db.execute(
        select(DeliveryAssignment).where(
            DeliveryAssignment.status.in_(["ACCEPTED", "PICKUP_PENDING", "PICKED_UP", "IN_TRANSIT"])
        )
    ).scalars().all()
    active_deliveries = []
    for m in active_assignments:
        live = get_live_driver_location(m.id)
        if not live:
            last = db.execute(
                select(DeliveryLocation)
                .where(DeliveryLocation.assignment_id == m.id)
                .order_by(DeliveryLocation.created_at.desc())
            ).scalars().first()
            if last:
                live = {
                    "latitude": last.latitude,
                    "longitude": last.longitude,
                    "recorded_at": last.created_at.isoformat(),
                }
        active_deliveries.append(
            {
                "id": m.id,
                "mission_code": m.mission_code,
                "status": m.status,
                "urgency": m.urgency,
                "pickup_address": m.pickup_address,
                "dropoff_address": m.dropoff_address,
                "live_location": live,
            }
        )

    return {
        "organizations": organizations,
        "active_deliveries": active_deliveries,
        "generated_at": datetime.now(timezone.utc).isoformat(),
    }
