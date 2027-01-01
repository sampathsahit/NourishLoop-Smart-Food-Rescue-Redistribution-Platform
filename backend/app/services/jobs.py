"""Idempotent database-backed background jobs (safe to run via scheduler or CLI)."""
from datetime import datetime, timedelta, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.auth import RefreshToken
from app.models.communication import Notification
from app.models.donation import Donation, DonationStatusHistory
from app.models.infrastructure import BackgroundJob, EventOutbox
from app.models.inventory import InventoryRecord
from app.models.verification import DocumentExpiryRecord
from app.services.redis_service import publish_event


def _record_job(db: Session, job_name: str, summary: str) -> BackgroundJob:
    job = BackgroundJob(
        job_name=job_name,
        status="COMPLETED",
        attempts=1,
        result_summary=summary,
        completed_at=datetime.now(timezone.utc),
    )
    db.add(job)
    return job


def expire_overdue_donations(db: Session) -> int:
    now = datetime.now(timezone.utc)
    rows = db.execute(select(Donation).where(Donation.status == "POSTED")).scalars().all()
    count = 0
    for d in rows:
        deadline = d.pickup_deadline if d.pickup_deadline.tzinfo else d.pickup_deadline.replace(tzinfo=timezone.utc)
        if deadline <= now:
            d.status = "EXPIRED"
            db.add(
                DonationStatusHistory(
                    donation_id=d.id,
                    from_status="POSTED",
                    to_status="EXPIRED",
                    note="Automatically expired by background scheduler.",
                )
            )
            db.add(
                EventOutbox(
                    event_type="donation.expired",
                    aggregate_type="donation",
                    aggregate_id=d.id,
                    role_target="donor",
                    user_target_id=d.donor_user_id,
                    payload={"donation_id": d.id, "reference_code": d.reference_code},
                )
            )
            count += 1
    _record_job(db, "expire_overdue_donations", f"Expired {count} overdue listing(s).")
    db.commit()
    return count


def send_inventory_expiry_alerts(db: Session) -> int:
    now = datetime.now(timezone.utc)
    cutoff = now + timedelta(hours=24)
    rows = db.execute(select(InventoryRecord).where(InventoryRecord.remaining_quantity_kg > 0)).scalars().all()
    alerts = 0
    for inv in rows:
        use_by = inv.use_by_date if inv.use_by_date.tzinfo else inv.use_by_date.replace(tzinfo=timezone.utc)
        if now < use_by <= cutoff:
            db.add(
                Notification(
                    user_id=inv.receiver_user_id,
                    role_target="receiver",
                    category="EXPIRY",
                    title=f"Inventory expiring soon: {inv.title}",
                    message=f"{inv.remaining_quantity_kg} kg remaining; use by {use_by.isoformat()}.",
                    link="/receiver/inventory",
                )
            )
            alerts += 1
    _record_job(db, "send_inventory_expiry_alerts", f"Created {alerts} expiry alert(s).")
    db.commit()
    return alerts


def send_document_expiry_reminders(db: Session) -> int:
    cutoff = datetime.now(timezone.utc) + timedelta(days=30)
    recs = db.execute(
        select(DocumentExpiryRecord).where(
            DocumentExpiryRecord.expires_at <= cutoff,
            DocumentExpiryRecord.reminder_sent == False,  # noqa: E712
        )
    ).scalars().all()
    for r in recs:
        r.reminder_sent = True
    _record_job(db, "send_document_expiry_reminders", f"Marked {len(recs)} expiring document reminder(s).")
    db.commit()
    return len(recs)


def cleanup_expired_refresh_tokens(db: Session) -> int:
    now = datetime.now(timezone.utc)
    tokens = db.execute(select(RefreshToken)).scalars().all()
    removed = 0
    for t in tokens:
        exp = t.expires_at if t.expires_at.tzinfo else t.expires_at.replace(tzinfo=timezone.utc)
        if exp <= now or t.is_revoked:
            db.delete(t)
            removed += 1
    _record_job(db, "cleanup_expired_refresh_tokens", f"Removed {removed} expired/revoked refresh token(s).")
    db.commit()
    return removed


def flush_event_outbox(db: Session) -> int:
    events = db.execute(
        select(EventOutbox).where(EventOutbox.status == "PENDING").order_by(EventOutbox.created_at.asc()).limit(100)
    ).scalars().all()
    published = 0
    for ev in events:
        ev.attempts += 1
        ok = publish_event(
            "nourishloop_events",
            {
                "event_type": ev.event_type,
                "aggregate_type": ev.aggregate_type,
                "aggregate_id": ev.aggregate_id,
                "role_target": ev.role_target,
                "user_target_id": ev.user_target_id,
                "payload": ev.payload,
            },
        )
        if ok:
            ev.status = "PUBLISHED"
            ev.published_at = datetime.now(timezone.utc)
            published += 1
        else:
            ev.last_error = "Redis unavailable; retained in outbox for retry."
    _record_job(db, "flush_event_outbox", f"Published {published}/{len(events)} outbox event(s).")
    db.commit()
    return published


def run_all_maintenance_jobs(db: Session) -> dict[str, int]:
    return {
        "expired_donations": expire_overdue_donations(db),
        "inventory_expiry_alerts": send_inventory_expiry_alerts(db),
        "document_reminders": send_document_expiry_reminders(db),
        "cleaned_tokens": cleanup_expired_refresh_tokens(db),
        "published_outbox_events": flush_event_outbox(db),
    }
