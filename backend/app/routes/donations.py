import secrets
import uuid
from datetime import datetime, timezone
from pathlib import Path

from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.permissions import ROLE_ADMIN, ROLE_DONOR
from app.database.connection import get_db
from app.dependencies.auth import get_current_user, require_roles
from app.models.auth import User
from app.models.communication import Notification
from app.models.donation import (
    Donation,
    DonationImage,
    DonationSafetyCheck,
    DonationStatusHistory,
    FoodCategory,
    PickupLocation,
)
from app.models.organization import OrganizationMember
from app.schemas.common import DonationCancelRequest, DonationCreateRequest, DonationUpdateRequest

router = APIRouter(prefix="/donations", tags=["Donations"])


def _serialize_donation(d: Donation, db: Session) -> dict:
    sc = d.safety_check
    loc = db.get(PickupLocation, d.pickup_location_id) if d.pickup_location_id else None
    cat = db.get(FoodCategory, d.category_id) if d.category_id else None
    return {
        "id": d.id,
        "reference_code": d.reference_code,
        "donor_user_id": d.donor_user_id,
        "organization_id": d.organization_id,
        "title": d.title,
        "category": cat.name if cat else "Prepared Meals",
        "description": d.description,
        "quantity": d.quantity,
        "quantity_unit": d.quantity_unit,
        "quantity_kg": d.quantity_kg,
        "available_quantity_kg": d.available_quantity_kg,
        "estimated_servings": d.estimated_servings,
        "prepared_at": d.prepared_at,
        "safe_use_deadline": d.safe_use_deadline,
        "pickup_start": d.pickup_start,
        "pickup_deadline": d.pickup_deadline,
        "storage_condition": d.storage_condition,
        "temperature_note": d.temperature_note,
        "packaging_info": d.packaging_info,
        "handling_instructions": d.handling_instructions,
        "dietary_tags": d.dietary_tags or [],
        "pickup_address": loc.street_address if loc else None,
        "pickup_city": loc.city if loc else None,
        "status": d.status,
        "flagged_for_review": d.flagged_for_review,
        "review_reason": d.review_reason,
        "safety_check": (
            {
                "requires_manual_review": sc.requires_manual_review,
                "warning_notes": sc.warning_notes,
            }
            if sc
            else None
        ),
        "created_at": d.created_at,
    }


@router.get("/public")
def list_public_donations(
    search: str | None = Query(default=None),
    category: str | None = Query(default=None),
    city: str | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=12, ge=1, le=50),
    db: Session = Depends(get_db),
):
    """Privacy-safe public marketplace endpoint (no phone, exact private notes, or OTPs)."""
    now = datetime.now(timezone.utc)
    stmt = (
        select(Donation)
        .where(Donation.status == "POSTED", Donation.flagged_for_review == False)  # noqa: E712
        .order_by(Donation.pickup_deadline.asc())
    )
    if search:
        stmt = stmt.where(Donation.title.ilike(f"%{search}%"))
    items = db.execute(stmt.offset((page - 1) * page_size).limit(page_size)).scalars().all()
    results = []
    for d in items:
        deadline = d.pickup_deadline if d.pickup_deadline.tzinfo else d.pickup_deadline.replace(tzinfo=timezone.utc)
        if deadline <= now:
            continue
        loc = db.get(PickupLocation, d.pickup_location_id) if d.pickup_location_id else None
        cat = db.get(FoodCategory, d.category_id) if d.category_id else None
        if category and cat and cat.name.lower() != category.lower():
            continue
        if city and loc and loc.city.lower() != city.lower():
            continue
        primary_img = d.images[0].image_url if d.images else None
        results.append(
            {
                "id": d.id,
                "reference_code": d.reference_code,
                "title": d.title,
                "category": cat.name if cat else "Prepared Meals",
                "quantity_kg": d.available_quantity_kg,
                "estimated_servings": d.estimated_servings,
                "city": loc.city if loc else None,
                "pickup_deadline": d.pickup_deadline,
                "storage_condition": d.storage_condition,
                "dietary_tags": d.dietary_tags or [],
                "status": d.status,
                "image_url": primary_img,
            }
        )
    return results


@router.get("/categories")
def list_categories(db: Session = Depends(get_db)):
    cats = db.execute(select(FoodCategory).order_by(FoodCategory.name)).scalars().all()
    if not cats:
        return [
            {"name": n}
            for n in [
                "Prepared Meals",
                "Fresh Vegetables",
                "Fruits",
                "Bakery Products",
                "Dairy Products",
                "Packaged Food",
                "Event Surplus",
                "Other",
            ]
        ]
    return [{"id": c.id, "code": c.code, "name": c.name} for c in cats]


@router.get("")
def list_donations(
    status_filter: str | None = Query(default=None, alias="status"),
    city: str | None = Query(default=None),
    search: str | None = Query(default=None),
    mine_only: bool = Query(default=False),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    stmt = select(Donation).order_by(Donation.created_at.desc())
    if mine_only and user.role.name == ROLE_DONOR:
        stmt = stmt.where(Donation.donor_user_id == user.id)
    elif user.role.name != ROLE_ADMIN and not mine_only:
        stmt = stmt.where(Donation.status != "DRAFT")
    if status_filter:
        stmt = stmt.where(Donation.status == status_filter)
    if search:
        stmt = stmt.where(Donation.title.ilike(f"%{search}%"))
    items = db.execute(stmt.offset((page - 1) * page_size).limit(page_size)).scalars().all()
    return [_serialize_donation(d, db) for d in items]


@router.post("", status_code=201)
def create_donation(
    payload: DonationCreateRequest,
    user: User = Depends(require_roles(ROLE_DONOR)),
    db: Session = Depends(get_db),
):
    if user.is_suspended or user.verification_status == "SUSPENDED":
        raise HTTPException(status_code=403, detail="Suspended accounts cannot create donations.")
    if not payload.as_draft and user.verification_status != "VERIFIED":
        raise HTTPException(
            status_code=403,
            detail="Unverified donors can save drafts only. Complete Trust & Safety verification to publish.",
        )

    cat_code = payload.category_name.lower().replace(" ", "_")
    cat = db.execute(select(FoodCategory).where(FoodCategory.code == cat_code)).scalar_one_or_none()
    if not cat:
        cat = FoodCategory(code=cat_code, name=payload.category_name)
        db.add(cat)
        db.flush()

    member = db.execute(select(OrganizationMember).where(OrganizationMember.user_id == user.id)).scalars().first()
    loc = PickupLocation(
        organization_id=member.organization_id if member else None,
        street_address=payload.pickup_address or (user.profile.address if user.profile else "Pickup address"),
        city=payload.pickup_city or (user.profile.city if user.profile else "City"),
        contact_person=user.profile.full_name if user.profile else None,
        contact_phone=user.phone,
        instructions=payload.handling_instructions,
    )
    db.add(loc)
    db.flush()

    sc = payload.safety_check
    unchecked = [
        name
        for name, ok in {
            "freshly_prepared_or_unexpired": sc.freshly_prepared_or_unexpired,
            "proper_temperature_maintained": sc.proper_temperature_maintained,
            "clean_sealed_packaging": sc.clean_sealed_packaging,
            "allergens_labeled": sc.allergens_labeled,
            "no_contamination_observed": sc.no_contamination_observed,
        }.items()
        if not ok
    ]
    requires_review = bool(unchecked)
    warning = f"Unchecked safety item(s): {', '.join(unchecked)} — manual review advised." if unchecked else None

    status_val = "DRAFT" if payload.as_draft else "POSTED"
    donation = Donation(
        reference_code=f"NL-{secrets.token_hex(3).upper()}",
        donor_user_id=user.id,
        organization_id=member.organization_id if member else None,
        category_id=cat.id,
        pickup_location_id=loc.id,
        title=payload.title,
        description=payload.description,
        quantity=payload.quantity,
        quantity_unit=payload.quantity_unit,
        quantity_kg=payload.quantity_kg,
        available_quantity_kg=payload.quantity_kg,
        estimated_servings=payload.estimated_servings,
        prepared_at=payload.prepared_at,
        safe_use_deadline=payload.safe_use_deadline,
        pickup_start=payload.pickup_start,
        pickup_deadline=payload.pickup_deadline,
        storage_condition=payload.storage_condition,
        temperature_note=payload.temperature_note,
        packaging_info=payload.packaging_info,
        handling_instructions=payload.handling_instructions,
        dietary_tags=payload.dietary_tags,
        status=status_val,
        flagged_for_review=requires_review,
        review_reason=warning,
    )
    db.add(donation)
    db.flush()

    db.add(
        DonationSafetyCheck(
            donation_id=donation.id,
            freshly_prepared_or_unexpired=sc.freshly_prepared_or_unexpired,
            proper_temperature_maintained=sc.proper_temperature_maintained,
            clean_sealed_packaging=sc.clean_sealed_packaging,
            allergens_labeled=sc.allergens_labeled,
            no_contamination_observed=sc.no_contamination_observed,
            requires_manual_review=requires_review,
            warning_notes=warning,
        )
    )
    if payload.image_url:
        db.add(DonationImage(donation_id=donation.id, image_url=payload.image_url, is_primary=True))
    db.add(
        DonationStatusHistory(
            donation_id=donation.id,
            actor_id=user.id,
            from_status=None,
            to_status=status_val,
            note=warning or "Created via NourishLoop API.",
        )
    )
    if status_val == "POSTED":
        db.add(
            Notification(
                role_target="receiver",
                category="DONATION",
                title=f"New donation: {donation.title}",
                message=f"{donation.quantity_kg} kg available until {donation.pickup_deadline.isoformat()}.",
                link=f"/receiver/donations/{donation.id}",
            )
        )
    db.commit()
    db.refresh(donation)
    return _serialize_donation(donation, db)


@router.get("/{donation_id}")
def get_donation(donation_id: str, _: User = Depends(get_current_user), db: Session = Depends(get_db)):
    d = db.get(Donation, donation_id)
    if not d:
        raise HTTPException(status_code=404, detail="Donation not found.")
    return _serialize_donation(d, db)


@router.patch("/{donation_id}")
def update_donation(
    donation_id: str,
    payload: DonationUpdateRequest,
    user: User = Depends(require_roles(ROLE_DONOR, ROLE_ADMIN)),
    db: Session = Depends(get_db),
):
    d = db.get(Donation, donation_id)
    if not d:
        raise HTTPException(status_code=404, detail="Donation not found.")
    if user.role.name != ROLE_ADMIN and d.donor_user_id != user.id:
        raise HTTPException(status_code=403, detail="Not permitted to edit this donation.")
    if d.status not in ("DRAFT", "POSTED"):
        raise HTTPException(status_code=400, detail=f"Cannot edit donation in status {d.status}.")
    updates = payload.model_dump(exclude_unset=True)
    for key, value in updates.items():
        setattr(d, key, value)
        if key == "quantity_kg" and value is not None:
            d.available_quantity_kg = value
    db.add(
        DonationStatusHistory(
            donation_id=d.id,
            actor_id=user.id,
            from_status=d.status,
            to_status=d.status,
            note=f"Updated fields: {', '.join(updates.keys()) or 'none'}",
        )
    )
    db.commit()
    db.refresh(d)
    return _serialize_donation(d, db)


@router.post("/{donation_id}/images", status_code=201)
async def upload_donation_image(
    donation_id: str,
    file: UploadFile = File(...),
    user: User = Depends(require_roles(ROLE_DONOR, ROLE_ADMIN)),
    db: Session = Depends(get_db),
):
    d = db.get(Donation, donation_id)
    if not d:
        raise HTTPException(status_code=404, detail="Donation not found.")
    if user.role.name != ROLE_ADMIN and d.donor_user_id != user.id:
        raise HTTPException(status_code=403, detail="Not permitted to upload images for this donation.")
    settings = get_settings()
    orig_name = Path(file.filename or "food.jpg").name
    ext = Path(orig_name).suffix.lower()
    if ext not in {".png", ".jpg", ".jpeg", ".webp"}:
        raise HTTPException(status_code=400, detail="Allowed image types: PNG, JPG, JPEG, WEBP.")
    data = await file.read()
    max_bytes = settings.MAX_UPLOAD_SIZE_MB * 1024 * 1024
    if len(data) == 0 or len(data) > max_bytes:
        raise HTTPException(status_code=400, detail=f"Image must be between 1 byte and {settings.MAX_UPLOAD_SIZE_MB} MB.")
    folder = settings.upload_path / "donations" / d.id
    folder.mkdir(parents=True, exist_ok=True)
    safe_name = f"{uuid.uuid4().hex}{ext}"
    target = (folder / safe_name).resolve()
    if not str(target).startswith(str(settings.upload_path.resolve())):
        raise HTTPException(status_code=400, detail="Invalid upload path.")
    target.write_bytes(data)
    img = DonationImage(donation_id=d.id, image_url=f"donations/{d.id}/{safe_name}", is_primary=len(d.images) == 0)
    db.add(img)
    db.commit()
    db.refresh(img)
    return {"id": img.id, "donation_id": d.id, "image_url": img.image_url, "is_primary": img.is_primary}


@router.delete("/{donation_id}")
def delete_draft(donation_id: str, user: User = Depends(require_roles(ROLE_DONOR)), db: Session = Depends(get_db)):
    d = db.get(Donation, donation_id)
    if not d or d.donor_user_id != user.id:
        raise HTTPException(status_code=404, detail="Donation not found.")
    if d.status != "DRAFT":
        raise HTTPException(status_code=400, detail="Only draft donations can be deleted.")
    db.delete(d)
    db.commit()
    return {"deleted": True, "id": donation_id}


@router.post("/{donation_id}/publish")
def publish_draft(donation_id: str, user: User = Depends(require_roles(ROLE_DONOR)), db: Session = Depends(get_db)):
    if user.verification_status != "VERIFIED":
        raise HTTPException(status_code=403, detail="Only verified donors can publish active donations.")
    d = db.get(Donation, donation_id)
    if not d or d.donor_user_id != user.id:
        raise HTTPException(status_code=404, detail="Donation not found.")
    if d.status != "DRAFT":
        raise HTTPException(status_code=400, detail="Only draft donations can be published.")
    d.status = "POSTED"
    db.add(DonationStatusHistory(donation_id=d.id, actor_id=user.id, from_status="DRAFT", to_status="POSTED", note="Published draft."))
    db.commit()
    return _serialize_donation(d, db)


@router.post("/{donation_id}/cancel")
def cancel_donation(
    donation_id: str,
    payload: DonationCancelRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    d = db.get(Donation, donation_id)
    if not d:
        raise HTTPException(status_code=404, detail="Donation not found.")
    if user.role.name != ROLE_ADMIN and d.donor_user_id != user.id:
        raise HTTPException(status_code=403, detail="Not permitted to cancel this donation.")
    if d.status in ("DELIVERED", "DISTRIBUTED", "CANCELLED"):
        raise HTTPException(status_code=400, detail=f"Cannot cancel donation in status {d.status}.")
    prev = d.status
    d.status = "CANCELLED"
    db.add(DonationStatusHistory(donation_id=d.id, actor_id=user.id, from_status=prev, to_status="CANCELLED", note=payload.reason))
    db.add(
        Notification(
            role_target="ALL",
            category="SYSTEM",
            title=f"Donation {d.reference_code} cancelled",
            message=payload.reason,
        )
    )
    db.commit()
    return {"id": d.id, "status": d.status}


@router.get("/{donation_id}/history")
def donation_history(donation_id: str, _: User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = db.execute(
        select(DonationStatusHistory)
        .where(DonationStatusHistory.donation_id == donation_id)
        .order_by(DonationStatusHistory.created_at.asc())
    ).scalars().all()
    return [
        {"from_status": r.from_status, "to_status": r.to_status, "note": r.note, "created_at": r.created_at}
        for r in rows
    ]
