import uuid
from datetime import datetime

from sqlalchemy import DateTime, Float, ForeignKey, Integer, String
from sqlalchemy.orm import Mapped, mapped_column

from app.database.base import Base, TimestampMixin


def _uuid() -> str:
    return str(uuid.uuid4())


class ImpactRecord(Base, TimestampMixin):
    __tablename__ = "impact_records"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    donation_id: Mapped[str | None] = mapped_column(ForeignKey("donations.id", ondelete="SET NULL"), index=True)
    food_rescued_kg: Mapped[float] = mapped_column(Float, nullable=False)
    estimated_meals: Mapped[int] = mapped_column(Integer, nullable=False)
    estimated_co2_saved_kg: Mapped[float] = mapped_column(Float, nullable=False)
    conversion_note: Mapped[str] = mapped_column(String(200), default="Illustrative ratio estimate", nullable=False)


class DonorAnalytics(Base, TimestampMixin):
    __tablename__ = "donor_analytics"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    donor_user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False)
    total_donations: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    total_kg_rescued: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    estimated_meals: Mapped[int] = mapped_column(Integer, default=0, nullable=False)


class ReceiverAnalytics(Base, TimestampMixin):
    __tablename__ = "receiver_analytics"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    receiver_user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False)
    total_received_kg: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    total_distributed_kg: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    beneficiaries_served: Mapped[int] = mapped_column(Integer, default=0, nullable=False)


class DeliveryAnalytics(Base, TimestampMixin):
    __tablename__ = "delivery_analytics"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    partner_id: Mapped[str] = mapped_column(ForeignKey("delivery_partners.id", ondelete="CASCADE"), unique=True, nullable=False)
    completed_missions: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    total_distance_km: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    total_kg_transported: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)


class PlatformAnalytics(Base, TimestampMixin):
    __tablename__ = "platform_analytics"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    snapshot_date: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, index=True)
    total_users: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    total_donations: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    total_kg_rescued: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    estimated_meals: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
