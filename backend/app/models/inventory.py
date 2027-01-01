import uuid
from datetime import datetime

from sqlalchemy import DateTime, Float, ForeignKey, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.database.base import Base, TimestampMixin


def _uuid() -> str:
    return str(uuid.uuid4())


class BeneficiaryGroup(Base, TimestampMixin):
    __tablename__ = "beneficiary_groups"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    organization_id: Mapped[str] = mapped_column(ForeignKey("organizations.id", ondelete="CASCADE"), nullable=False, index=True)
    name: Mapped[str] = mapped_column(String(140), nullable=False)
    headcount: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    notes: Mapped[str | None] = mapped_column(Text)


class InventoryRecord(Base, TimestampMixin):
    __tablename__ = "inventory_records"
    __table_args__ = (UniqueConstraint("donation_id", "receiver_user_id", name="uq_inventory_donation_receiver"),)

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    receiver_user_id: Mapped[str] = mapped_column(ForeignKey("users.id"), nullable=False, index=True)
    organization_id: Mapped[str | None] = mapped_column(ForeignKey("organizations.id", ondelete="SET NULL"))
    donation_id: Mapped[str | None] = mapped_column(ForeignKey("donations.id", ondelete="SET NULL"))
    title: Mapped[str] = mapped_column(String(180), nullable=False)
    category_name: Mapped[str] = mapped_column(String(80), nullable=False)
    received_quantity_kg: Mapped[float] = mapped_column(Float, nullable=False)
    remaining_quantity_kg: Mapped[float] = mapped_column(Float, nullable=False)
    distributed_quantity_kg: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    received_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    use_by_date: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, index=True)
    storage_location: Mapped[str] = mapped_column(String(140), nullable=False)


class InventoryMovement(Base, TimestampMixin):
    __tablename__ = "inventory_movements"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    inventory_id: Mapped[str] = mapped_column(ForeignKey("inventory_records.id", ondelete="CASCADE"), nullable=False, index=True)
    movement_type: Mapped[str] = mapped_column(String(24), nullable=False)  # IN | OUT | EXPIRED | ADJUST
    quantity_kg: Mapped[float] = mapped_column(Float, nullable=False)
    note: Mapped[str | None] = mapped_column(Text)


class DistributionRecord(Base, TimestampMixin):
    __tablename__ = "distribution_records"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    receiver_user_id: Mapped[str] = mapped_column(ForeignKey("users.id"), nullable=False, index=True)
    beneficiary_group_id: Mapped[str | None] = mapped_column(ForeignKey("beneficiary_groups.id", ondelete="SET NULL"))
    beneficiaries_count: Mapped[int] = mapped_column(Integer, nullable=False)
    total_quantity_kg: Mapped[float] = mapped_column(Float, nullable=False)
    location: Mapped[str] = mapped_column(String(200), nullable=False)
    distributed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    notes: Mapped[str | None] = mapped_column(Text)


class DistributionItem(Base, TimestampMixin):
    __tablename__ = "distribution_items"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    distribution_id: Mapped[str] = mapped_column(ForeignKey("distribution_records.id", ondelete="CASCADE"), nullable=False, index=True)
    inventory_id: Mapped[str] = mapped_column(ForeignKey("inventory_records.id", ondelete="CASCADE"), nullable=False)
    quantity_kg: Mapped[float] = mapped_column(Float, nullable=False)
