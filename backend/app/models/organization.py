import uuid
from datetime import datetime

from sqlalchemy import Boolean, DateTime, Float, ForeignKey, Integer, JSON, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.base import Base, TimestampMixin


def _uuid() -> str:
    return str(uuid.uuid4())


class OrganizationType(Base):
    __tablename__ = "organization_types"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    code: Mapped[str] = mapped_column(String(40), unique=True, nullable=False)
    name: Mapped[str] = mapped_column(String(100), nullable=False)
    role_scope: Mapped[str] = mapped_column(String(32), nullable=False)  # donor | receiver


class Organization(Base, TimestampMixin):
    __tablename__ = "organizations"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    name: Mapped[str] = mapped_column(String(180), nullable=False, index=True)
    role_scope: Mapped[str] = mapped_column(String(32), nullable=False, index=True)  # donor | receiver
    org_type_id: Mapped[int | None] = mapped_column(ForeignKey("organization_types.id"))
    business_category: Mapped[str | None] = mapped_column(String(120))
    registration_number_masked: Mapped[str | None] = mapped_column(String(80))
    fssai_number_masked: Mapped[str | None] = mapped_column(String(80))
    darpan_id_masked: Mapped[str | None] = mapped_column(String(80))
    contact_person: Mapped[str | None] = mapped_column(String(140))
    contact_phone: Mapped[str | None] = mapped_column(String(32))
    contact_email: Mapped[str | None] = mapped_column(String(190))
    operating_hours: Mapped[str | None] = mapped_column(String(120))
    beneficiaries_served: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    daily_requirement_kg: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    max_capacity_kg: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    storage_available: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    refrigeration_available: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    dietary_preferences: Mapped[list | None] = mapped_column(JSON)
    verification_status: Mapped[str] = mapped_column(String(40), default="NOT_SUBMITTED", nullable=False, index=True)
    last_verified_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    members: Mapped[list["OrganizationMember"]] = relationship(back_populates="organization", cascade="all, delete-orphan")
    addresses: Mapped[list["OrganizationAddress"]] = relationship(back_populates="organization", cascade="all, delete-orphan")


class OrganizationMember(Base, TimestampMixin):
    __tablename__ = "organization_members"
    __table_args__ = (UniqueConstraint("organization_id", "user_id", name="uq_org_member"),)

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    organization_id: Mapped[str] = mapped_column(ForeignKey("organizations.id", ondelete="CASCADE"), nullable=False)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    member_role: Mapped[str] = mapped_column(String(40), default="owner", nullable=False)
    is_primary: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)

    organization: Mapped["Organization"] = relationship(back_populates="members")


class OrganizationAddress(Base, TimestampMixin):
    __tablename__ = "organization_addresses"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    organization_id: Mapped[str] = mapped_column(ForeignKey("organizations.id", ondelete="CASCADE"), nullable=False, index=True)
    label: Mapped[str] = mapped_column(String(80), default="Headquarters", nullable=False)
    street_address: Mapped[str] = mapped_column(String(255), nullable=False)
    city: Mapped[str] = mapped_column(String(100), nullable=False, index=True)
    state: Mapped[str] = mapped_column(String(100), nullable=False)
    pin_code: Mapped[str] = mapped_column(String(20), nullable=False)
    latitude: Mapped[float | None] = mapped_column(Float)
    longitude: Mapped[float | None] = mapped_column(Float)
    is_default: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    organization: Mapped["Organization"] = relationship(back_populates="addresses")


class OrganizationBranch(Base, TimestampMixin):
    __tablename__ = "organization_branches"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    organization_id: Mapped[str] = mapped_column(ForeignKey("organizations.id", ondelete="CASCADE"), nullable=False, index=True)
    name: Mapped[str] = mapped_column(String(140), nullable=False)
    address_id: Mapped[str | None] = mapped_column(ForeignKey("organization_addresses.id"))
    contact_phone: Mapped[str | None] = mapped_column(String(32))
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)


class OrganizationDocument(Base, TimestampMixin):
    __tablename__ = "organization_documents"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    organization_id: Mapped[str] = mapped_column(ForeignKey("organizations.id", ondelete="CASCADE"), nullable=False, index=True)
    doc_type: Mapped[str] = mapped_column(String(80), nullable=False)
    masked_ref: Mapped[str | None] = mapped_column(String(80))
    storage_key: Mapped[str] = mapped_column(String(255), nullable=False)
    original_filename: Mapped[str] = mapped_column(String(255), nullable=False)
    mime_type: Mapped[str | None] = mapped_column(String(100))
    expires_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    status: Mapped[str] = mapped_column(String(32), default="PENDING", nullable=False)
