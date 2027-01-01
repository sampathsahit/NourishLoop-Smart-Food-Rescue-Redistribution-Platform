import uuid
from datetime import datetime

from sqlalchemy import Boolean, DateTime, Float, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.database.base import Base, TimestampMixin


def _uuid() -> str:
    return str(uuid.uuid4())


class DeliveryPartner(Base, TimestampMixin):
    __tablename__ = "delivery_partners"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False)
    onboarding_type: Mapped[str] = mapped_column(String(40), default="INDIVIDUAL", nullable=False)
    service_area: Mapped[str | None] = mapped_column(String(200))
    preferred_hours: Mapped[str | None] = mapped_column(String(120))
    licence_number_masked: Mapped[str | None] = mapped_column(String(80))
    payout_account_masked: Mapped[str | None] = mapped_column(String(80))
    is_online: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    rating: Mapped[float] = mapped_column(Float, default=5.0, nullable=False)
    on_time_pct: Mapped[float] = mapped_column(Float, default=100.0, nullable=False)
    completed_deliveries: Mapped[int] = mapped_column(Integer, default=0, nullable=False)


class DeliveryVehicle(Base, TimestampMixin):
    __tablename__ = "delivery_vehicles"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    partner_id: Mapped[str] = mapped_column(ForeignKey("delivery_partners.id", ondelete="CASCADE"), nullable=False, index=True)
    vehicle_type: Mapped[str] = mapped_column(String(60), nullable=False)
    registration_masked: Mapped[str] = mapped_column(String(80), nullable=False)
    capacity_kg: Mapped[float] = mapped_column(Float, default=40.0, nullable=False)
    insulated_carrier: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    insurance_expires_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    is_primary: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)


class DeliveryAssignment(Base, TimestampMixin):
    __tablename__ = "delivery_assignments"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    mission_code: Mapped[str] = mapped_column(String(24), unique=True, nullable=False, index=True)
    donation_id: Mapped[str] = mapped_column(ForeignKey("donations.id", ondelete="CASCADE"), nullable=False, index=True)
    claim_id: Mapped[str | None] = mapped_column(ForeignKey("donation_claims.id", ondelete="SET NULL"))
    partner_id: Mapped[str | None] = mapped_column(ForeignKey("delivery_partners.id", ondelete="SET NULL"), index=True)
    pickup_address: Mapped[str] = mapped_column(String(255), nullable=False)
    dropoff_address: Mapped[str] = mapped_column(String(255), nullable=False)
    distance_km: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    eta_minutes: Mapped[int] = mapped_column(Integer, default=20, nullable=False)
    estimated_earnings: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    urgency: Mapped[str] = mapped_column(String(24), default="NORMAL", nullable=False)
    status: Mapped[str] = mapped_column(String(32), default="AVAILABLE", nullable=False, index=True)
    accepted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    picked_up_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    delivered_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class DeliveryStatusHistory(Base, TimestampMixin):
    __tablename__ = "delivery_status_history"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    assignment_id: Mapped[str] = mapped_column(ForeignKey("delivery_assignments.id", ondelete="CASCADE"), nullable=False, index=True)
    actor_id: Mapped[str | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"))
    from_status: Mapped[str | None] = mapped_column(String(32))
    to_status: Mapped[str] = mapped_column(String(32), nullable=False)
    note: Mapped[str | None] = mapped_column(Text)


class DeliveryLocation(Base, TimestampMixin):
    __tablename__ = "delivery_locations"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    assignment_id: Mapped[str] = mapped_column(ForeignKey("delivery_assignments.id", ondelete="CASCADE"), nullable=False, index=True)
    latitude: Mapped[float] = mapped_column(Float, nullable=False)
    longitude: Mapped[float] = mapped_column(Float, nullable=False)
    note: Mapped[str | None] = mapped_column(String(120))


class DeliveryProof(Base, TimestampMixin):
    __tablename__ = "delivery_proofs"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    assignment_id: Mapped[str] = mapped_column(ForeignKey("delivery_assignments.id", ondelete="CASCADE"), nullable=False, index=True)
    proof_type: Mapped[str] = mapped_column(String(24), nullable=False)  # PICKUP | DROPOFF
    storage_key: Mapped[str | None] = mapped_column(String(255))
    note: Mapped[str | None] = mapped_column(Text)


class DeliveryOTP(Base, TimestampMixin):
    __tablename__ = "delivery_otps"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    assignment_id: Mapped[str] = mapped_column(ForeignKey("delivery_assignments.id", ondelete="CASCADE"), nullable=False, index=True)
    otp_type: Mapped[str] = mapped_column(String(20), nullable=False)  # PICKUP | DROPOFF
    otp_hash: Mapped[str] = mapped_column(String(128), nullable=False)
    attempt_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    is_verified: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
