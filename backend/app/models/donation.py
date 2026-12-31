import uuid
from datetime import datetime

from sqlalchemy import Boolean, DateTime, Float, ForeignKey, Integer, JSON, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.base import Base, TimestampMixin


def _uuid() -> str:
    return str(uuid.uuid4())


class FoodCategory(Base):
    __tablename__ = "food_categories"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    code: Mapped[str] = mapped_column(String(50), unique=True, nullable=False)
    name: Mapped[str] = mapped_column(String(100), nullable=False)
    description: Mapped[str | None] = mapped_column(String(255))


class FoodAllergen(Base):
    __tablename__ = "food_allergens"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    code: Mapped[str] = mapped_column(String(50), unique=True, nullable=False)
    name: Mapped[str] = mapped_column(String(100), nullable=False)


class FoodItem(Base, TimestampMixin):
    __tablename__ = "food_items"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    category_id: Mapped[int | None] = mapped_column(ForeignKey("food_categories.id"))
    name: Mapped[str] = mapped_column(String(160), nullable=False)
    description: Mapped[str | None] = mapped_column(Text)
    default_storage: Mapped[str | None] = mapped_column(String(60))


class PickupLocation(Base, TimestampMixin):
    __tablename__ = "pickup_locations"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    organization_id: Mapped[str | None] = mapped_column(ForeignKey("organizations.id", ondelete="SET NULL"), index=True)
    street_address: Mapped[str] = mapped_column(String(255), nullable=False)
    city: Mapped[str] = mapped_column(String(100), nullable=False, index=True)
    state: Mapped[str | None] = mapped_column(String(100))
    pin_code: Mapped[str | None] = mapped_column(String(20))
    latitude: Mapped[float | None] = mapped_column(Float)
    longitude: Mapped[float | None] = mapped_column(Float)
    contact_person: Mapped[str | None] = mapped_column(String(140))
    contact_phone: Mapped[str | None] = mapped_column(String(32))
    instructions: Mapped[str | None] = mapped_column(Text)


class Donation(Base, TimestampMixin):
    __tablename__ = "donations"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    reference_code: Mapped[str] = mapped_column(String(24), unique=True, nullable=False, index=True)
    donor_user_id: Mapped[str] = mapped_column(ForeignKey("users.id"), nullable=False, index=True)
    organization_id: Mapped[str | None] = mapped_column(ForeignKey("organizations.id", ondelete="SET NULL"), index=True)
    category_id: Mapped[int | None] = mapped_column(ForeignKey("food_categories.id"))
    pickup_location_id: Mapped[str | None] = mapped_column(ForeignKey("pickup_locations.id"))
    title: Mapped[str] = mapped_column(String(200), nullable=False, index=True)
    description: Mapped[str | None] = mapped_column(Text)
    quantity: Mapped[float] = mapped_column(Float, nullable=False)
    quantity_unit: Mapped[str] = mapped_column(String(30), default="kg", nullable=False)
    quantity_kg: Mapped[float] = mapped_column(Float, nullable=False)
    available_quantity_kg: Mapped[float] = mapped_column(Float, nullable=False)
    estimated_servings: Mapped[int] = mapped_column(Integer, nullable=False)
    prepared_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    safe_use_deadline: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, index=True)
    pickup_start: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    pickup_deadline: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, index=True)
    storage_condition: Mapped[str] = mapped_column(String(80), nullable=False)
    temperature_note: Mapped[str | None] = mapped_column(String(140))
    packaging_info: Mapped[str | None] = mapped_column(String(180))
    handling_instructions: Mapped[str | None] = mapped_column(Text)
    dietary_tags: Mapped[list | None] = mapped_column(JSON)
    status: Mapped[str] = mapped_column(String(32), default="DRAFT", nullable=False, index=True)
    flagged_for_review: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    review_reason: Mapped[str | None] = mapped_column(Text)

    images: Mapped[list["DonationImage"]] = relationship(back_populates="donation", cascade="all, delete-orphan")
    safety_check: Mapped["DonationSafetyCheck | None"] = relationship(back_populates="donation", uselist=False, cascade="all, delete-orphan")


class DonationImage(Base, TimestampMixin):
    __tablename__ = "donation_images"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    donation_id: Mapped[str] = mapped_column(ForeignKey("donations.id", ondelete="CASCADE"), nullable=False, index=True)
    image_url: Mapped[str] = mapped_column(String(500), nullable=False)
    is_primary: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)

    donation: Mapped["Donation"] = relationship(back_populates="images")


class DonationAllergen(Base):
    __tablename__ = "donation_allergens"
    __table_args__ = (UniqueConstraint("donation_id", "allergen_id", name="uq_donation_allergen"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    donation_id: Mapped[str] = mapped_column(ForeignKey("donations.id", ondelete="CASCADE"), nullable=False)
    allergen_id: Mapped[int] = mapped_column(ForeignKey("food_allergens.id", ondelete="CASCADE"), nullable=False)


class DonationSafetyCheck(Base, TimestampMixin):
    __tablename__ = "donation_safety_checks"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    donation_id: Mapped[str] = mapped_column(ForeignKey("donations.id", ondelete="CASCADE"), unique=True, nullable=False)
    freshly_prepared_or_unexpired: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    proper_temperature_maintained: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    clean_sealed_packaging: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    allergens_labeled: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    no_contamination_observed: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    requires_manual_review: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    warning_notes: Mapped[str | None] = mapped_column(Text)

    donation: Mapped["Donation"] = relationship(back_populates="safety_check")


class DonationStatusHistory(Base, TimestampMixin):
    __tablename__ = "donation_status_history"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    donation_id: Mapped[str] = mapped_column(ForeignKey("donations.id", ondelete="CASCADE"), nullable=False, index=True)
    actor_id: Mapped[str | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"))
    from_status: Mapped[str | None] = mapped_column(String(32))
    to_status: Mapped[str] = mapped_column(String(32), nullable=False)
    note: Mapped[str | None] = mapped_column(Text)
