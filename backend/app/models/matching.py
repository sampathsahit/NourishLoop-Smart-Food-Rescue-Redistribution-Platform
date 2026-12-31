import uuid
from datetime import datetime

from sqlalchemy import Boolean, DateTime, Float, ForeignKey, Integer, JSON, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.database.base import Base, TimestampMixin


def _uuid() -> str:
    return str(uuid.uuid4())


class FoodRequest(Base, TimestampMixin):
    __tablename__ = "food_requests"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    receiver_user_id: Mapped[str] = mapped_column(ForeignKey("users.id"), nullable=False, index=True)
    organization_id: Mapped[str | None] = mapped_column(ForeignKey("organizations.id", ondelete="SET NULL"))
    category_id: Mapped[int | None] = mapped_column(ForeignKey("food_categories.id"))
    title: Mapped[str] = mapped_column(String(180), nullable=False)
    quantity_kg: Mapped[float] = mapped_column(Float, nullable=False)
    beneficiaries_count: Mapped[int] = mapped_column(Integer, nullable=False)
    required_by: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    urgency: Mapped[str] = mapped_column(String(24), default="NORMAL", nullable=False)
    delivery_preference: Mapped[str] = mapped_column(String(60), default="DELIVERY_PARTNER", nullable=False)
    status: Mapped[str] = mapped_column(String(24), default="OPEN", nullable=False, index=True)


class MatchingPreference(Base, TimestampMixin):
    __tablename__ = "matching_preferences"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    organization_id: Mapped[str] = mapped_column(ForeignKey("organizations.id", ondelete="CASCADE"), unique=True, nullable=False)
    max_distance_km: Mapped[float] = mapped_column(Float, default=15.0, nullable=False)
    preferred_categories: Mapped[list | None] = mapped_column(JSON)
    dietary_requirements: Mapped[list | None] = mapped_column(JSON)
    requires_delivery_partner: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)


class MatchingRecord(Base, TimestampMixin):
    __tablename__ = "matching_records"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    donation_id: Mapped[str] = mapped_column(ForeignKey("donations.id", ondelete="CASCADE"), nullable=False, index=True)
    receiver_user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    score: Mapped[float] = mapped_column(Float, nullable=False)
    reasons: Mapped[list | None] = mapped_column(JSON)
    algorithm_version: Mapped[str] = mapped_column(String(32), default="rule-v1", nullable=False)


class DonationClaim(Base, TimestampMixin):
    __tablename__ = "donation_claims"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    donation_id: Mapped[str] = mapped_column(ForeignKey("donations.id", ondelete="CASCADE"), nullable=False, index=True)
    receiver_user_id: Mapped[str] = mapped_column(ForeignKey("users.id"), nullable=False, index=True)
    organization_id: Mapped[str | None] = mapped_column(ForeignKey("organizations.id", ondelete="SET NULL"))
    claimed_quantity_kg: Mapped[float] = mapped_column(Float, nullable=False)
    needs_delivery_partner: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    status: Mapped[str] = mapped_column(String(32), default="CONFIRMED", nullable=False, index=True)
    notes: Mapped[str | None] = mapped_column(Text)


class ClaimStatusHistory(Base, TimestampMixin):
    __tablename__ = "claim_status_history"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    claim_id: Mapped[str] = mapped_column(ForeignKey("donation_claims.id", ondelete="CASCADE"), nullable=False, index=True)
    actor_id: Mapped[str | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"))
    from_status: Mapped[str | None] = mapped_column(String(32))
    to_status: Mapped[str] = mapped_column(String(32), nullable=False)
    note: Mapped[str | None] = mapped_column(Text)
