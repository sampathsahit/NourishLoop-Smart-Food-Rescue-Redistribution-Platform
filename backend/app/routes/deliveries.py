from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.permissions import ALLOWED_DELIVERY_TRANSITIONS, ROLE_ADMIN, ROLE_DELIVERY
from app.core.security import hash_token
from app.database.connection import get_db
from app.dependencies.auth import get_current_user, require_roles, require_verified_role
from app.models.auth import User
from app.models.communication import Notification
from app.models.delivery import (
    DeliveryAssignment,
    DeliveryLocation,
    DeliveryOTP,
    DeliveryPartner,
    DeliveryProof,
    DeliveryStatusHistory,
)
from app.models.donation import Donation, DonationStatusHistory
from app.models.inventory import InventoryMovement, InventoryRecord
from app.models.matching import DonationClaim
from app.schemas.common import DeliveryLocationUpdateRequest, DeliveryStatusUpdateRequest
from app.services.geo_ml import haversine_km
from app.services.redis_service import (
    delete_live_driver_location,
    get_live_driver_location,
    publish_event,
    set_live_driver_location,
)

router = APIRouter(prefix="/deliveries", tags=["Deliveries"])


def _get_partner(db: Session, user: User) -> DeliveryPartner:
    partner = db.execute(select(DeliveryPartner).where(DeliveryPartner.user_id == user.id)).scalar_one_or_none()
    if not partner:
        partner = DeliveryPartner(user_id=user.id)
        db.add(partner)
        db.flush()
    return partner


@router.get("/missions")
def list_missions(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    stmt = select(DeliveryAssignment).order_by(DeliveryAssignment.created_at.desc())
    if user.role.name == ROLE_DELIVERY:
        partner = _get_partner(db, user)
        stmt = stmt.where(
            (DeliveryAssignment.status == "AVAILABLE") | (DeliveryAssignment.partner_id == partner.id)
        )
    elif user.role.name != ROLE_ADMIN:
        raise HTTPException(status_code=403, detail="Access restricted to delivery partners and admins.")
    rows = db.execute(stmt).scalars().all()
    return [
        {
            "id": m.id,
            "mission_code": m.mission_code,
            "donation_id": m.donation_id,
            "pickup_address": m.pickup_address,
            "dropoff_address": m.dropoff_address,
            "distance_km": m.distance_km,
            "eta_minutes": m.eta_minutes,
            "estimated_earnings": m.estimated_earnings,
            "urgency": m.urgency,
            "status": m.status,
            "partner_id": m.partner_id,
        }
        for m in rows
    ]


@router.post("/availability")
def toggle_availability(user: User = Depends(require_verified_role(ROLE_DELIVERY)), db: Session = Depends(get_db)):
    partner = _get_partner(db, user)
    partner.is_online = not partner.is_online
    db.commit()
    return {"is_online": partner.is_online}


@router.post("/{assignment_id}/accept")
def accept_mission(
    assignment_id: str,
    user: User = Depends(require_verified_role(ROLE_DELIVERY)),
    db: Session = Depends(get_db),
):
    partner = _get_partner(db, user)
    mission = db.execute(
        select(DeliveryAssignment).where(DeliveryAssignment.id == assignment_id).with_for_update()
    ).scalar_one_or_none()
    if not mission:
        raise HTTPException(status_code=404, detail="Mission not found.")
    if mission.status != "AVAILABLE":
        raise HTTPException(status_code=409, detail="Mission already assigned or unavailable.")

    mission.partner_id = partner.id
    mission.status = "ACCEPTED"
    mission.accepted_at = datetime.now(timezone.utc)
    donation = db.get(Donation, mission.donation_id)
    if donation:
        donation.status = "DELIVERY_ASSIGNED"
        db.add(DonationStatusHistory(donation_id=donation.id, actor_id=user.id, from_status="CLAIMED", to_status="DELIVERY_ASSIGNED", note=f"Accepted by courier ({mission.mission_code})."))
    db.add(DeliveryStatusHistory(assignment_id=mission.id, actor_id=user.id, from_status="AVAILABLE", to_status="ACCEPTED", note="Mission accepted."))
    db.commit()
    return {"id": mission.id, "status": mission.status}


@router.post("/{assignment_id}/status")
def update_delivery_status(
    assignment_id: str,
    payload: DeliveryStatusUpdateRequest,
    user: User = Depends(require_roles(ROLE_DELIVERY, ROLE_ADMIN)),
    db: Session = Depends(get_db),
):
    mission = db.get(DeliveryAssignment, assignment_id)
    if not mission:
        raise HTTPException(status_code=404, detail="Mission not found.")
    if user.role.name == ROLE_DELIVERY:
        partner = _get_partner(db, user)
        if mission.partner_id != partner.id:
            raise HTTPException(status_code=403, detail="You are not assigned to this mission.")

    allowed = ALLOWED_DELIVERY_TRANSITIONS.get(mission.status, set())
    if payload.status not in allowed:
        raise HTTPException(
            status_code=400,
            detail=f"Invalid status transition from {mission.status} to {payload.status}.",
        )

    settings = get_settings()
    now = datetime.now(timezone.utc)

    if payload.status == "PICKED_UP":
        otp_rec = db.execute(
            select(DeliveryOTP).where(DeliveryOTP.assignment_id == mission.id, DeliveryOTP.otp_type == "PICKUP")
        ).scalars().first()
        if otp_rec and not otp_rec.is_verified:
            exp = otp_rec.expires_at if otp_rec.expires_at.tzinfo else otp_rec.expires_at.replace(tzinfo=timezone.utc)
            if exp <= now:
                raise HTTPException(status_code=400, detail="Pickup OTP has expired.")
            if otp_rec.attempt_count >= settings.MAX_OTP_ATTEMPTS:
                raise HTTPException(status_code=429, detail="Maximum pickup OTP attempts exceeded.")
            if not payload.otp or hash_token(payload.otp) != otp_rec.otp_hash:
                otp_rec.attempt_count += 1
                db.commit()
                raise HTTPException(status_code=400, detail="Valid pickup OTP required before confirming pickup.")
            otp_rec.is_verified = True
        mission.picked_up_at = now

    if payload.status == "DELIVERED":
        otp_rec = db.execute(
            select(DeliveryOTP).where(DeliveryOTP.assignment_id == mission.id, DeliveryOTP.otp_type == "DROPOFF")
        ).scalars().first()
        if otp_rec and not otp_rec.is_verified:
            exp = otp_rec.expires_at if otp_rec.expires_at.tzinfo else otp_rec.expires_at.replace(tzinfo=timezone.utc)
            if exp <= now:
                raise HTTPException(status_code=400, detail="Drop-off OTP has expired.")
            if otp_rec.attempt_count >= settings.MAX_OTP_ATTEMPTS:
                raise HTTPException(status_code=429, detail="Maximum drop-off OTP attempts exceeded.")
            if not payload.otp or hash_token(payload.otp) != otp_rec.otp_hash:
                otp_rec.attempt_count += 1
                db.commit()
                raise HTTPException(status_code=400, detail="Valid drop-off OTP required to complete delivery.")
            otp_rec.is_verified = True
        mission.delivered_at = now

    prev = mission.status
    mission.status = payload.status
    db.add(DeliveryStatusHistory(assignment_id=mission.id, actor_id=user.id, from_status=prev, to_status=payload.status, note=payload.note))

    donation = db.get(Donation, mission.donation_id)
    if donation:
        mapped = {
            "PICKED_UP": "PICKED_UP",
            "IN_TRANSIT": "IN_TRANSIT",
            "DELIVERED": "DELIVERED",
        }.get(payload.status)
        if mapped:
            donation.status = mapped
            db.add(DonationStatusHistory(donation_id=donation.id, actor_id=user.id, from_status=prev, to_status=mapped, note=payload.note or f"Delivery status: {mapped}"))

        if payload.status == "DELIVERED":
            claim = db.get(DonationClaim, mission.claim_id) if mission.claim_id else None
            if claim:
                claim.status = "COMPLETED"
                existing_inv = db.execute(
                    select(InventoryRecord).where(
                        InventoryRecord.donation_id == donation.id,
                        InventoryRecord.receiver_user_id == claim.receiver_user_id,
                    )
                ).scalar_one_or_none()
                if not existing_inv:
                    inv = InventoryRecord(
                        receiver_user_id=claim.receiver_user_id,
                        organization_id=claim.organization_id,
                        donation_id=donation.id,
                        title=donation.title,
                        category_name="Rescued Donation",
                        received_quantity_kg=claim.claimed_quantity_kg,
                        remaining_quantity_kg=claim.claimed_quantity_kg,
                        received_at=datetime.now(timezone.utc),
                        use_by_date=donation.safe_use_deadline,
                        storage_location="Incoming Receiving Bay",
                    )
                    db.add(inv)
                    db.flush()
                    db.add(InventoryMovement(inventory_id=inv.id, movement_type="IN", quantity_kg=claim.claimed_quantity_kg, note=f"Delivered via {mission.mission_code}"))
                db.add(Notification(user_id=claim.receiver_user_id, role_target="receiver", category="DELIVERY", title="Food delivered", message=f"{donation.title} added to your inventory."))

            if mission.partner_id:
                partner = db.get(DeliveryPartner, mission.partner_id)
                if partner:
                    partner.completed_deliveries += 1

    db.commit()
    if payload.status in ("DELIVERED", "CANCELLED", "FAILED"):
        delete_live_driver_location(mission.id)
    publish_event(
        "nourishloop_events",
        {
            "type": "delivery.status_updated",
            "assignment_id": mission.id,
            "status": mission.status,
            "role_target": "ALL",
            "title": f"Delivery {mission.mission_code}",
            "message": f"Status updated to {mission.status.replace('_', ' ')}",
        },
    )
    return {"id": mission.id, "status": mission.status}


@router.post("/{assignment_id}/location")
def update_location(
    assignment_id: str,
    payload: DeliveryLocationUpdateRequest,
    user: User = Depends(require_roles(ROLE_DELIVERY)),
    db: Session = Depends(get_db),
):
    mission = db.get(DeliveryAssignment, assignment_id)
    if not mission:
        raise HTTPException(status_code=404, detail="Mission not found.")
    partner = _get_partner(db, user)
    if mission.partner_id != partner.id:
        raise HTTPException(status_code=403, detail="Only the assigned courier can post location updates.")
    if mission.status not in ("ACCEPTED", "PICKUP_PENDING", "PICKED_UP", "IN_TRANSIT"):
        raise HTTPException(status_code=409, detail=f"Tracking is inactive for mission status {mission.status}.")

    now = datetime.now(timezone.utc)
    prev_live = get_live_driver_location(mission.id)
    if prev_live:
        try:
            moved_km = haversine_km(
                float(prev_live["latitude"]),
                float(prev_live["longitude"]),
                payload.latitude,
                payload.longitude,
            )
            if moved_km < 0.005:  # < 5 metres duplicate suppression
                return {"id": prev_live.get("id"), "recorded": False, "deduplicated": True}
        except Exception:
            pass

    loc = DeliveryLocation(
        assignment_id=mission.id,
        latitude=payload.latitude,
        longitude=payload.longitude,
        note=payload.note,
    )
    db.add(loc)
    db.commit()
    db.refresh(loc)

    live_payload = {
        "id": loc.id,
        "assignment_id": mission.id,
        "latitude": payload.latitude,
        "longitude": payload.longitude,
        "recorded_at": now.isoformat(),
        "note": payload.note,
    }
    set_live_driver_location(mission.id, live_payload, ttl_seconds=1800)

    donation = db.get(Donation, mission.donation_id)
    claim = db.get(DonationClaim, mission.claim_id) if mission.claim_id else None
    base_event = {
        "type": "delivery.location_updated",
        "assignment_id": mission.id,
        "mission_code": mission.mission_code,
        "latitude": payload.latitude,
        "longitude": payload.longitude,
        "recorded_at": now.isoformat(),
    }
    if donation:
        publish_event("nourishloop_events", {**base_event, "user_target_id": donation.donor_user_id})
    if claim:
        publish_event("nourishloop_events", {**base_event, "user_target_id": claim.receiver_user_id})
    publish_event("nourishloop_events", {**base_event, "role_target": "admin"})

    return {"id": loc.id, "recorded": True, "deduplicated": False, "recorded_at": now.isoformat()}


@router.get("/{assignment_id}/tracking")
def get_live_tracking(
    assignment_id: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Authorized live tracking snapshot for assigned courier, owning donor, claiming NGO, or admin."""
    mission = db.get(DeliveryAssignment, assignment_id)
    if not mission:
        raise HTTPException(status_code=404, detail="Mission not found.")
    donation = db.get(Donation, mission.donation_id)
    claim = db.get(DonationClaim, mission.claim_id) if mission.claim_id else None
    partner = db.get(DeliveryPartner, mission.partner_id) if mission.partner_id else None

    authorized = user.role.name == ROLE_ADMIN
    if not authorized and user.role.name == ROLE_DELIVERY and partner and partner.user_id == user.id:
        authorized = True
    if not authorized and donation and donation.donor_user_id == user.id:
        authorized = True
    if not authorized and claim and claim.receiver_user_id == user.id:
        authorized = True
    if not authorized:
        raise HTTPException(status_code=403, detail="Not authorized to track this delivery.")

    live = get_live_driver_location(mission.id)
    if not live:
        last = db.execute(
            select(DeliveryLocation)
            .where(DeliveryLocation.assignment_id == mission.id)
            .order_by(DeliveryLocation.created_at.desc())
        ).scalars().first()
        if last:
            live = {
                "id": last.id,
                "latitude": last.latitude,
                "longitude": last.longitude,
                "recorded_at": last.created_at.isoformat(),
                "note": last.note,
            }

    is_stale = False
    if live and live.get("recorded_at"):
        try:
            rec_dt = datetime.fromisoformat(str(live["recorded_at"]).replace("Z", "+00:00"))
            if rec_dt.tzinfo is None:
                rec_dt = rec_dt.replace(tzinfo=timezone.utc)
            is_stale = (datetime.now(timezone.utc) - rec_dt).total_seconds() > 90
        except Exception:
            is_stale = True

    driver_user = db.get(User, partner.user_id) if partner else None
    driver_info = (
        {
            "name": driver_user.profile.full_name if (driver_user and driver_user.profile) else "Assigned Courier",
            "verified": bool(driver_user and driver_user.verification_status == "VERIFIED"),
            "rating": partner.rating,
            "completed_deliveries": partner.completed_deliveries,
            "on_time_pct": partner.on_time_pct,
        }
        if partner
        else None
    )

    history = db.execute(
        select(DeliveryStatusHistory)
        .where(DeliveryStatusHistory.assignment_id == mission.id)
        .order_by(DeliveryStatusHistory.created_at.asc())
    ).scalars().all()

    return {
        "assignment_id": mission.id,
        "mission_code": mission.mission_code,
        "status": mission.status,
        "urgency": mission.urgency,
        "pickup_address": mission.pickup_address,
        "dropoff_address": mission.dropoff_address,
        "distance_km": mission.distance_km,
        "eta_minutes": mission.eta_minutes,
        "driver": driver_info,
        "live_location": live,
        "is_stale": is_stale,
        "timeline": [
            {"from_status": h.from_status, "to_status": h.to_status, "note": h.note, "at": h.created_at}
            for h in history
        ],
    }


@router.post("/{assignment_id}/reject")
def reject_mission(
    assignment_id: str,
    user: User = Depends(require_verified_role(ROLE_DELIVERY)),
    db: Session = Depends(get_db),
):
    mission = db.get(DeliveryAssignment, assignment_id)
    if not mission:
        raise HTTPException(status_code=404, detail="Mission not found.")
    if mission.status != "AVAILABLE":
        raise HTTPException(status_code=409, detail="Only available missions can be dismissed.")
    # Record dismissal without cancelling availability for other eligible couriers
    db.add(DeliveryStatusHistory(assignment_id=mission.id, actor_id=user.id, from_status="AVAILABLE", to_status="AVAILABLE", note="Dismissed by courier."))
    db.commit()
    return {"id": mission.id, "dismissed": True}


@router.get("/{assignment_id}/otp-access")
def check_otp_access(
    assignment_id: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Couriers are strictly forbidden from viewing OTP values before verification."""
    mission = db.get(DeliveryAssignment, assignment_id)
    if not mission:
        raise HTTPException(status_code=404, detail="Mission not found.")
    if user.role.name == ROLE_DELIVERY:
        raise HTTPException(status_code=403, detail="Delivery partners cannot view OTPs directly.")
    donation = db.get(Donation, mission.donation_id)
    claim = db.get(DonationClaim, mission.claim_id) if mission.claim_id else None
    if user.role.name == "donor" and donation and donation.donor_user_id == user.id:
        return {"role": "donor", "allowed_otp_type": "PICKUP", "note": "Share pickup OTP verbally on courier arrival."}
    if user.role.name == "receiver" and claim and claim.receiver_user_id == user.id:
        return {"role": "receiver", "allowed_otp_type": "DROPOFF", "note": "Share drop-off OTP verbally after inspecting delivery."}
    if user.role.name == ROLE_ADMIN:
        return {"role": "admin", "allowed_otp_type": "AUDIT_ONLY"}
    raise HTTPException(status_code=403, detail="Not authorized for this mission.")


@router.post("/{assignment_id}/proof")
def record_proof(
    assignment_id: str,
    proof_type: str = "DROPOFF",
    note: str = "Photo proof recorded",
    user: User = Depends(require_roles(ROLE_DELIVERY)),
    db: Session = Depends(get_db),
):
    mission = db.get(DeliveryAssignment, assignment_id)
    if not mission:
        raise HTTPException(status_code=404, detail="Mission not found.")
    partner = _get_partner(db, user)
    if mission.partner_id != partner.id:
        raise HTTPException(status_code=403, detail="Only the assigned courier can upload proof.")
    p = DeliveryProof(assignment_id=mission.id, proof_type=proof_type.upper(), note=note)
    db.add(p)
    db.commit()
    return {"id": p.id, "proof_type": p.proof_type}
