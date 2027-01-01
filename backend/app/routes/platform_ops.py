from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import func, select
from sqlalchemy.orm import Session, joinedload

from app.core.config import get_settings
from app.core.permissions import ROLE_ADMIN, ROLE_RECEIVER
from app.database.connection import get_db
from app.dependencies.auth import get_current_user, require_roles
from app.models.auth import User
from app.models.communication import Complaint, Notification
from app.models.delivery import DeliveryAssignment
from app.models.donation import Donation
from app.models.inventory import DistributionItem, DistributionRecord, InventoryMovement, InventoryRecord
from app.models.matching import DonationClaim
from app.models.infrastructure import PlatformSetting
from app.models.verification import AccountSuspension, AdminAuditLog, VerificationRequest
from app.schemas.common import (
    AdminSettingsUpdateRequest,
    ComplaintCreateRequest,
    ComplaintUpdateRequest,
    DistributionCreateRequest,
    InventoryCreateRequest,
)

router = APIRouter(tags=["Inventory, Distribution, Admin & Analytics"])


# --- INVENTORY & DISTRIBUTION ---
@router.get("/inventory")
def list_inventory(user: User = Depends(require_roles(ROLE_RECEIVER, ROLE_ADMIN)), db: Session = Depends(get_db)):
    stmt = select(InventoryRecord).order_by(InventoryRecord.use_by_date.asc())
    if user.role.name == ROLE_RECEIVER:
        stmt = stmt.where(InventoryRecord.receiver_user_id == user.id)
    rows = db.execute(stmt).scalars().all()
    return [
        {
            "id": i.id,
            "title": i.title,
            "category_name": i.category_name,
            "received_quantity_kg": i.received_quantity_kg,
            "remaining_quantity_kg": i.remaining_quantity_kg,
            "distributed_quantity_kg": i.distributed_quantity_kg,
            "use_by_date": i.use_by_date,
            "storage_location": i.storage_location,
        }
        for i in rows
    ]


@router.post("/inventory", status_code=201)
def add_inventory(payload: InventoryCreateRequest, user: User = Depends(require_roles(ROLE_RECEIVER)), db: Session = Depends(get_db)):
    rec = InventoryRecord(
        receiver_user_id=user.id,
        donation_id=payload.donation_id,
        title=payload.title,
        category_name=payload.category_name,
        received_quantity_kg=payload.received_quantity_kg,
        remaining_quantity_kg=payload.received_quantity_kg,
        received_at=datetime.now(timezone.utc),
        use_by_date=payload.use_by_date,
        storage_location=payload.storage_location,
    )
    db.add(rec)
    db.flush()
    db.add(InventoryMovement(inventory_id=rec.id, movement_type="IN", quantity_kg=payload.received_quantity_kg, note="Manual stock entry."))
    db.commit()
    return {"id": rec.id, "remaining_quantity_kg": rec.remaining_quantity_kg}


@router.post("/distributions", status_code=201)
def record_distribution(
    payload: DistributionCreateRequest,
    user: User = Depends(require_roles(ROLE_RECEIVER)),
    db: Session = Depends(get_db),
):
    inv = db.execute(
        select(InventoryRecord).where(InventoryRecord.id == payload.inventory_id).with_for_update()
    ).scalar_one_or_none()
    if not inv or inv.receiver_user_id != user.id:
        raise HTTPException(status_code=404, detail="Inventory item not found.")
    if payload.quantity_kg > inv.remaining_quantity_kg:
        raise HTTPException(
            status_code=400,
            detail=f"Cannot distribute {payload.quantity_kg} kg; only {inv.remaining_quantity_kg} kg remaining in inventory.",
        )

    inv.remaining_quantity_kg = round(inv.remaining_quantity_kg - payload.quantity_kg, 2)
    inv.distributed_quantity_kg = round(inv.distributed_quantity_kg + payload.quantity_kg, 2)
    dist = DistributionRecord(
        receiver_user_id=user.id,
        beneficiaries_count=payload.beneficiaries_count,
        total_quantity_kg=payload.quantity_kg,
        location=payload.location,
        distributed_at=datetime.now(timezone.utc),
        notes=payload.notes,
    )
    db.add(dist)
    db.flush()
    db.add(DistributionItem(distribution_id=dist.id, inventory_id=inv.id, quantity_kg=payload.quantity_kg))
    db.add(InventoryMovement(inventory_id=inv.id, movement_type="OUT", quantity_kg=payload.quantity_kg, note=f"Distributed to {payload.beneficiaries_count} beneficiaries"))
    if inv.donation_id and inv.remaining_quantity_kg <= 0:
        don = db.get(Donation, inv.donation_id)
        if don:
            don.status = "DISTRIBUTED"
    db.commit()
    return {"id": dist.id, "remaining_quantity_kg": inv.remaining_quantity_kg}


@router.get("/distributions")
def list_distributions(user: User = Depends(require_roles(ROLE_RECEIVER, ROLE_ADMIN)), db: Session = Depends(get_db)):
    stmt = select(DistributionRecord).order_by(DistributionRecord.distributed_at.desc())
    if user.role.name == ROLE_RECEIVER:
        stmt = stmt.where(DistributionRecord.receiver_user_id == user.id)
    rows = db.execute(stmt).scalars().all()
    return [
        {
            "id": d.id,
            "beneficiaries_count": d.beneficiaries_count,
            "total_quantity_kg": d.total_quantity_kg,
            "location": d.location,
            "distributed_at": d.distributed_at,
        }
        for d in rows
    ]


# --- NOTIFICATIONS ---
@router.get("/notifications")
def list_notifications(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = db.execute(
        select(Notification)
        .where(
            (Notification.user_id == user.id)
            | ((Notification.user_id.is_(None)) & (Notification.role_target.in_(["ALL", user.role.name])))
        )
        .order_by(Notification.created_at.desc())
        .limit(50)
    ).scalars().all()
    return [
        {"id": n.id, "category": n.category, "title": n.title, "message": n.message, "is_read": n.is_read, "link": n.link, "created_at": n.created_at}
        for n in rows
    ]


@router.post("/notifications/{notif_id}/read")
def mark_read(notif_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    n = db.get(Notification, notif_id)
    if not n:
        raise HTTPException(status_code=404, detail="Notification not found.")
    if n.user_id and n.user_id != user.id and user.role.name != ROLE_ADMIN:
        raise HTTPException(status_code=403, detail="Cannot modify another user's notification.")
    n.is_read = True
    db.commit()
    return {"ok": True}


@router.post("/notifications/read-all")
def mark_all_read(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = db.execute(
        select(Notification).where(Notification.user_id == user.id, Notification.is_read == False)  # noqa: E712
    ).scalars().all()
    for n in rows:
        n.is_read = True
    db.commit()
    return {"ok": True, "updated": len(rows)}


@router.post("/admin/donations/{donation_id}/flag")
def admin_flag_donation(
    donation_id: str,
    flagged: bool = True,
    reason: str = "Admin safety review",
    admin: User = Depends(require_roles(ROLE_ADMIN)),
    db: Session = Depends(get_db),
):
    d = db.get(Donation, donation_id)
    if not d:
        raise HTTPException(status_code=404, detail="Donation not found.")
    d.flagged_for_review = flagged
    d.review_reason = reason if flagged else None
    db.add(
        AdminAuditLog(
            actor_id=admin.id,
            action="DONATION_FLAGGED" if flagged else "DONATION_FLAG_CLEARED",
            target_type="donation",
            target_id=d.id,
            details=reason,
            severity="warning" if flagged else "info",
        )
    )
    db.commit()
    return {"id": d.id, "flagged_for_review": d.flagged_for_review}


# --- COMPLAINTS ---
@router.post("/complaints", status_code=201)
def create_complaint(payload: ComplaintCreateRequest, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    c = Complaint(
        reporter_id=user.id,
        target_user_id=payload.target_user_id,
        donation_id=payload.donation_id,
        complaint_type=payload.complaint_type,
        description=payload.description,
    )
    db.add(c)
    db.commit()
    return {"id": c.id, "status": c.status}


@router.get("/complaints")
def list_complaints(_: User = Depends(require_roles(ROLE_ADMIN)), db: Session = Depends(get_db)):
    rows = db.execute(select(Complaint).order_by(Complaint.created_at.desc())).scalars().all()
    return [
        {"id": c.id, "complaint_type": c.complaint_type, "description": c.description, "status": c.status, "admin_notes": c.admin_notes, "created_at": c.created_at}
        for c in rows
    ]


@router.patch("/complaints/{complaint_id}")
def update_complaint(complaint_id: str, payload: ComplaintUpdateRequest, admin: User = Depends(require_roles(ROLE_ADMIN)), db: Session = Depends(get_db)):
    c = db.get(Complaint, complaint_id)
    if not c:
        raise HTTPException(status_code=404, detail="Complaint not found.")
    prev = c.status
    c.status = payload.status
    c.admin_notes = payload.admin_notes or c.admin_notes
    db.add(AdminAuditLog(actor_id=admin.id, action=f"COMPLAINT_{payload.status}", target_type="complaint", target_id=c.id, previous_status=prev, new_status=payload.status))
    db.commit()
    return {"id": c.id, "status": c.status}


# --- ANALYTICS & ADMIN ---
@router.get("/analytics/summary")
def analytics_summary(db: Session = Depends(get_db)):
    settings = get_settings()
    total_kg = db.execute(select(func.coalesce(func.sum(Donation.quantity_kg), 0.0)).where(Donation.status != "DRAFT")).scalar() or 0.0
    total_donations = db.execute(select(func.count(Donation.id)).where(Donation.status != "DRAFT")).scalar() or 0
    return {
        "total_donations": int(total_donations),
        "total_food_rescued_kg": round(float(total_kg), 1),
        "estimated_meals": int(round(float(total_kg) * settings.MEAL_CONVERSION_FACTOR)),
        "estimated_co2_saved_kg": round(float(total_kg) * settings.CO2_KG_PER_KG_FOOD, 1),
        "estimation_note": f"Illustrative ratios: {settings.MEAL_CONVERSION_FACTOR} meals/kg and {settings.CO2_KG_PER_KG_FOOD} kg CO2e/kg food.",
    }


@router.get("/admin/dashboard")
def admin_dashboard(_: User = Depends(require_roles(ROLE_ADMIN)), db: Session = Depends(get_db)):
    settings = get_settings()
    total_users = db.execute(select(func.count(User.id))).scalar() or 0
    total_donations = db.execute(select(func.count(Donation.id))).scalar() or 0
    total_claims = db.execute(select(func.count(DonationClaim.id))).scalar() or 0
    active_deliveries = db.execute(select(func.count(DeliveryAssignment.id)).where(DeliveryAssignment.status.in_(["ACCEPTED", "PICKED_UP", "IN_TRANSIT"]))).scalar() or 0
    pending_ver = db.execute(select(func.count(VerificationRequest.id)).where(VerificationRequest.status.in_(["PENDING", "UNDER_REVIEW", "ADDITIONAL_DOCUMENTS_REQUIRED"]))).scalar() or 0
    total_kg = db.execute(select(func.coalesce(func.sum(Donation.quantity_kg), 0.0))).scalar() or 0.0
    return {
        "total_users": int(total_users),
        "total_donations": int(total_donations),
        "total_claims": int(total_claims),
        "active_deliveries": int(active_deliveries),
        "pending_verifications": int(pending_ver),
        "total_food_rescued_kg": round(float(total_kg), 1),
        "estimated_meals": int(round(float(total_kg) * settings.MEAL_CONVERSION_FACTOR)),
    }


@router.get("/admin/users")
def admin_list_users(role: str | None = Query(default=None), _: User = Depends(require_roles(ROLE_ADMIN)), db: Session = Depends(get_db)):
    users = db.execute(select(User).options(joinedload(User.role), joinedload(User.profile)).order_by(User.created_at.desc())).scalars().all()
    if role:
        users = [u for u in users if u.role and u.role.name == role]
    return [
        {
            "id": u.id,
            "email": u.email,
            "full_name": u.profile.full_name if u.profile else "",
            "role": u.role.name if u.role else "",
            "verification_status": u.verification_status,
            "is_suspended": u.is_suspended,
            "created_at": u.created_at,
        }
        for u in users
    ]


@router.post("/admin/users/{user_id}/suspend")
def suspend_user(user_id: str, reason: str = "Compliance review", admin: User = Depends(require_roles(ROLE_ADMIN)), db: Session = Depends(get_db)):
    u = db.get(User, user_id)
    if not u:
        raise HTTPException(status_code=404, detail="User not found.")
    prev = u.verification_status
    u.is_suspended = True
    u.verification_status = "SUSPENDED"
    db.add(AccountSuspension(user_id=u.id, suspended_by_id=admin.id, reason=reason))
    db.add(AdminAuditLog(actor_id=admin.id, action="USER_SUSPENDED", target_type="user", target_id=u.id, previous_status=prev, new_status="SUSPENDED", details=reason, severity="critical"))
    db.commit()
    return {"id": u.id, "verification_status": u.verification_status}


@router.post("/admin/users/{user_id}/restore")
def restore_user(user_id: str, admin: User = Depends(require_roles(ROLE_ADMIN)), db: Session = Depends(get_db)):
    u = db.get(User, user_id)
    if not u:
        raise HTTPException(status_code=404, detail="User not found.")
    prev = u.verification_status
    u.is_suspended = False
    u.verification_status = "VERIFIED"
    db.add(AdminAuditLog(actor_id=admin.id, action="USER_RESTORED", target_type="user", target_id=u.id, previous_status=prev, new_status="VERIFIED", details="Account restored by admin."))
    db.commit()
    return {"id": u.id, "verification_status": u.verification_status}


@router.get("/admin/settings")
def get_admin_settings(_: User = Depends(require_roles(ROLE_ADMIN)), db: Session = Depends(get_db)):
    settings = get_settings()
    rows = db.execute(select(PlatformSetting)).scalars().all()
    data = {
        "meal_conversion_factor": settings.MEAL_CONVERSION_FACTOR,
        "co2_kg_per_kg_food": settings.CO2_KG_PER_KG_FOOD,
        "reverification_cycle_days": settings.REVERIFICATION_CYCLE_DAYS,
    }
    for r in rows:
        data[r.key] = r.value_json
    return data


@router.patch("/admin/settings")
def update_admin_settings(
    payload: AdminSettingsUpdateRequest,
    admin: User = Depends(require_roles(ROLE_ADMIN)),
    db: Session = Depends(get_db),
):
    for key, val in payload.settings.items():
        row = db.execute(select(PlatformSetting).where(PlatformSetting.key == key)).scalar_one_or_none()
        if row:
            row.value_json = val
        else:
            db.add(PlatformSetting(key=key, value_json=val, description=f"Updated by admin {admin.email}"))
    db.add(
        AdminAuditLog(
            actor_id=admin.id,
            action="SETTINGS_UPDATED",
            target_type="platform_settings",
            target_id="global",
            details=f"Updated keys: {', '.join(payload.settings.keys())}",
        )
    )
    db.commit()
    return {"updated_keys": list(payload.settings.keys()), "settings": payload.settings}


@router.get("/admin/claims")
def admin_list_claims(_: User = Depends(require_roles(ROLE_ADMIN)), db: Session = Depends(get_db)):
    rows = db.execute(select(DonationClaim).order_by(DonationClaim.created_at.desc()).limit(100)).scalars().all()
    return [
        {
            "id": c.id,
            "donation_id": c.donation_id,
            "receiver_user_id": c.receiver_user_id,
            "claimed_quantity_kg": c.claimed_quantity_kg,
            "needs_delivery_partner": c.needs_delivery_partner,
            "status": c.status,
            "created_at": c.created_at,
        }
        for c in rows
    ]


@router.get("/admin/deliveries")
def admin_list_deliveries(_: User = Depends(require_roles(ROLE_ADMIN)), db: Session = Depends(get_db)):
    rows = db.execute(select(DeliveryAssignment).order_by(DeliveryAssignment.created_at.desc()).limit(100)).scalars().all()
    return [
        {
            "id": m.id,
            "mission_code": m.mission_code,
            "donation_id": m.donation_id,
            "partner_id": m.partner_id,
            "status": m.status,
            "urgency": m.urgency,
            "distance_km": m.distance_km,
            "eta_minutes": m.eta_minutes,
            "estimated_earnings": m.estimated_earnings,
            "created_at": m.created_at,
        }
        for m in rows
    ]


@router.get("/admin/analytics")
def admin_analytics(_: User = Depends(require_roles(ROLE_ADMIN)), db: Session = Depends(get_db)):
    settings = get_settings()
    by_status_rows = db.execute(
        select(Donation.status, func.count(Donation.id), func.coalesce(func.sum(Donation.quantity_kg), 0.0))
        .group_by(Donation.status)
    ).all()
    total_kg = sum(float(r[2]) for r in by_status_rows)
    return {
        "total_food_rescued_kg": round(total_kg, 1),
        "estimated_meals": int(round(total_kg * settings.MEAL_CONVERSION_FACTOR)),
        "estimated_co2_saved_kg": round(total_kg * settings.CO2_KG_PER_KG_FOOD, 1),
        "donations_by_status": [
            {"status": r[0], "count": int(r[1]), "quantity_kg": round(float(r[2]), 1)}
            for r in by_status_rows
        ],
    }
