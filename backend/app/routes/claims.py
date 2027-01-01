import secrets
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.permissions import ROLE_ADMIN, ROLE_RECEIVER
from app.core.security import generate_otp, hash_token
from app.database.connection import get_db
from app.dependencies.auth import get_current_user, require_roles, require_verified_role
from app.models.auth import User
from app.models.communication import Notification
from app.models.delivery import DeliveryAssignment, DeliveryOTP, DeliveryStatusHistory
from app.models.donation import Donation, DonationStatusHistory, FoodCategory, PickupLocation
from app.models.infrastructure import EventOutbox
from app.models.matching import ClaimStatusHistory, DonationClaim, FoodRequest
from app.models.organization import Organization, OrganizationMember
from app.schemas.common import ClaimCreateRequest, FoodRequestCreate

router = APIRouter(prefix="/claims", tags=["Claims & Matching"])


@router.get("")
def list_claims(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    stmt = select(DonationClaim).order_by(DonationClaim.created_at.desc())
    if user.role.name == ROLE_RECEIVER:
        stmt = stmt.where(DonationClaim.receiver_user_id == user.id)
    elif user.role.name != ROLE_ADMIN:
        raise HTTPException(status_code=403, detail="Not permitted to view claims.")
    rows = db.execute(stmt).scalars().all()
    return [
        {
            "id": c.id,
            "donation_id": c.donation_id,
            "receiver_user_id": c.receiver_user_id,
            "claimed_quantity_kg": c.claimed_quantity_kg,
            "needs_delivery_partner": c.needs_delivery_partner,
            "status": c.status,
            "notes": c.notes,
            "created_at": c.created_at,
        }
        for c in rows
    ]


@router.post("", status_code=201)
def create_claim(
    payload: ClaimCreateRequest,
    user: User = Depends(require_verified_role(ROLE_RECEIVER)),
    db: Session = Depends(get_db),
):
    donation = db.execute(
        select(Donation).where(Donation.id == payload.donation_id).with_for_update()
    ).scalar_one_or_none()
    if not donation:
        raise HTTPException(status_code=404, detail="Donation not found.")
    if donation.status != "POSTED":
        raise HTTPException(status_code=409, detail=f"Donation is not available (status: {donation.status}).")
    if donation.flagged_for_review:
        raise HTTPException(status_code=403, detail="This donation is flagged for safety review and cannot be claimed yet.")
    now = datetime.now(timezone.utc)
    deadline = donation.pickup_deadline
    if deadline.tzinfo is None:
        deadline = deadline.replace(tzinfo=timezone.utc)
    if deadline <= now:
        donation.status = "EXPIRED"
        db.commit()
        raise HTTPException(status_code=400, detail="Expired donations cannot be claimed.")

    qty = payload.claimed_quantity_kg or donation.available_quantity_kg
    if qty > donation.available_quantity_kg:
        raise HTTPException(status_code=400, detail=f"Only {donation.available_quantity_kg} kg available to claim.")

    member = db.execute(select(OrganizationMember).where(OrganizationMember.user_id == user.id)).scalars().first()
    claim = DonationClaim(
        donation_id=donation.id,
        receiver_user_id=user.id,
        organization_id=member.organization_id if member else None,
        claimed_quantity_kg=qty,
        needs_delivery_partner=payload.needs_delivery_partner,
        status="CONFIRMED",
        notes=payload.notes,
    )
    db.add(claim)
    db.flush()

    donation.available_quantity_kg = max(0.0, round(donation.available_quantity_kg - qty, 2))
    donation.status = "CLAIMED"
    db.add(ClaimStatusHistory(claim_id=claim.id, actor_id=user.id, from_status=None, to_status="CONFIRMED", note="Donation claimed."))
    db.add(DonationStatusHistory(donation_id=donation.id, actor_id=user.id, from_status="POSTED", to_status="CLAIMED", note=f"Claimed {qty} kg."))

    mission_id: str | None = None
    pickup_otp_demo: str | None = None
    dropoff_otp_demo: str | None = None

    if payload.needs_delivery_partner:
        loc = db.get(PickupLocation, donation.pickup_location_id) if donation.pickup_location_id else None
        org = db.get(Organization, member.organization_id) if member else None
        mission = DeliveryAssignment(
            mission_code=f"MIS-{secrets.token_hex(2).upper()}",
            donation_id=donation.id,
            claim_id=claim.id,
            pickup_address=loc.street_address if loc else "Donor Pickup Location",
            dropoff_address=f"{org.name if org else 'NGO'} Receiving Desk",
            distance_km=3.5,
            eta_minutes=15,
            estimated_earnings=190.0,
            urgency="URGENT" if (deadline - now).total_seconds() < 6 * 3600 else "NORMAL",
            status="AVAILABLE",
        )
        db.add(mission)
        db.flush()
        mission_id = mission.id
        pickup_otp_demo = generate_otp(4)
        dropoff_otp_demo = generate_otp(4)
        exp = now + timedelta(hours=24)
        db.add(DeliveryOTP(assignment_id=mission.id, otp_type="PICKUP", otp_hash=hash_token(pickup_otp_demo), expires_at=exp))
        db.add(DeliveryOTP(assignment_id=mission.id, otp_type="DROPOFF", otp_hash=hash_token(dropoff_otp_demo), expires_at=exp))
        db.add(DeliveryStatusHistory(assignment_id=mission.id, actor_id=user.id, from_status=None, to_status="AVAILABLE", note="Mission created from claim."))

    db.add(
        Notification(
            user_id=donation.donor_user_id,
            role_target="donor",
            category="CLAIM",
            title=f"Donation {donation.reference_code} claimed",
            message=f"Claimed {qty} kg.{f' Pickup OTP (dev): {pickup_otp_demo}' if pickup_otp_demo else ''}",
        )
    )
    db.add(
        EventOutbox(
            event_type="donation.claimed",
            aggregate_type="donation",
            aggregate_id=donation.id,
            role_target="donor",
            user_target_id=donation.donor_user_id,
            payload={"claim_id": claim.id, "donation_id": donation.id, "quantity_kg": qty},
        )
    )
    db.commit()
    settings = get_settings()
    resp = {
        "id": claim.id,
        "donation_id": donation.id,
        "status": claim.status,
        "mission_id": mission_id,
    }
    if not settings.is_production and pickup_otp_demo and dropoff_otp_demo:
        resp["pickup_otp_dev_only"] = pickup_otp_demo
        resp["dropoff_otp_dev_only"] = dropoff_otp_demo
    return resp


@router.post("/{claim_id}/cancel")
def cancel_claim(claim_id: str, user: User = Depends(require_roles(ROLE_RECEIVER, ROLE_ADMIN)), db: Session = Depends(get_db)):
    claim = db.get(DonationClaim, claim_id)
    if not claim:
        raise HTTPException(status_code=404, detail="Claim not found.")
    if user.role.name != ROLE_ADMIN and claim.receiver_user_id != user.id:
        raise HTTPException(status_code=403, detail="Not permitted to cancel this claim.")
    if claim.status in ("COMPLETED", "CANCELLED"):
        raise HTTPException(status_code=400, detail=f"Cannot cancel claim in status {claim.status}.")
    prev = claim.status
    claim.status = "CANCELLED"
    donation = db.get(Donation, claim.donation_id)
    if donation and donation.status in ("CLAIMED", "DELIVERY_ASSIGNED"):
        donation.available_quantity_kg = round(donation.available_quantity_kg + claim.claimed_quantity_kg, 2)
        donation.status = "POSTED"
        db.add(DonationStatusHistory(donation_id=donation.id, actor_id=user.id, from_status="CLAIMED", to_status="POSTED", note="Claim cancelled — relisted."))
    db.add(ClaimStatusHistory(claim_id=claim.id, actor_id=user.id, from_status=prev, to_status="CANCELLED", note="Cancelled by user."))
    db.commit()
    return {"id": claim.id, "status": claim.status}


@router.get("/recommendations")
def recommend_donations(user: User = Depends(require_verified_role(ROLE_RECEIVER)), db: Session = Depends(get_db)):
    donations = db.execute(select(Donation).where(Donation.status == "POSTED")).scalars().all()
    open_reqs = db.execute(
        select(FoodRequest).where(FoodRequest.receiver_user_id == user.id, FoodRequest.status == "OPEN")
    ).scalars().all()
    req_cats = {r.category_id for r in open_reqs if r.category_id}
    now = datetime.now(timezone.utc)

    results = []
    for d in donations:
        score = 50
        reasons: list[str] = []
        if d.category_id in req_cats:
            score += 25
            reasons.append("Matches open NGO food request")
        deadline = d.pickup_deadline if d.pickup_deadline.tzinfo else d.pickup_deadline.replace(tzinfo=timezone.utc)
        hrs_left = (deadline - now).total_seconds() / 3600
        if 0 < hrs_left <= 4:
            score += 15
            reasons.append("Priority rescue window closing soon")
        if d.dietary_tags:
            score += 6
            reasons.append("Dietary tags provided")
        results.append(
            {
                "donation_id": d.id,
                "reference_code": d.reference_code,
                "title": d.title,
                "quantity_kg": d.available_quantity_kg,
                "score": min(99, score),
                "reasons": reasons,
                "algorithm_version": "rule-v1",
            }
        )
    results.sort(key=lambda x: x["score"], reverse=True)
    return results


@router.post("/food-requests", status_code=201)
def create_food_request(payload: FoodRequestCreate, user: User = Depends(require_roles(ROLE_RECEIVER)), db: Session = Depends(get_db)):
    cat_code = payload.category_name.lower().replace(" ", "_")
    cat = db.execute(select(FoodCategory).where(FoodCategory.code == cat_code)).scalar_one_or_none()
    if not cat:
        cat = FoodCategory(code=cat_code, name=payload.category_name)
        db.add(cat)
        db.flush()
    req = FoodRequest(
        receiver_user_id=user.id,
        category_id=cat.id,
        title=payload.title,
        quantity_kg=payload.quantity_kg,
        beneficiaries_count=payload.beneficiaries_count,
        required_by=payload.required_by,
        urgency=payload.urgency,
        delivery_preference=payload.delivery_preference,
    )
    db.add(req)
    db.commit()
    db.refresh(req)
    return {"id": req.id, "title": req.title, "status": req.status}


@router.get("/food-requests")
def list_food_requests(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    stmt = select(FoodRequest).order_by(FoodRequest.created_at.desc())
    if user.role.name == ROLE_RECEIVER:
        stmt = stmt.where(FoodRequest.receiver_user_id == user.id)
    rows = db.execute(stmt).scalars().all()
    return [
        {
            "id": r.id,
            "title": r.title,
            "quantity_kg": r.quantity_kg,
            "beneficiaries_count": r.beneficiaries_count,
            "urgency": r.urgency,
            "status": r.status,
            "required_by": r.required_by,
        }
        for r in rows
    ]
