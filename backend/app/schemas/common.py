from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field


class APIModel(BaseModel):
    model_config = ConfigDict(from_attributes=True)


# --- AUTH ---
class RegisterRequest(BaseModel):
    role: Literal["donor", "receiver", "delivery"]
    full_name: str = Field(min_length=2, max_length=140)
    organization_name: str = Field(min_length=2, max_length=180)
    email: EmailStr
    phone: str = Field(min_length=7, max_length=32)
    password: str = Field(min_length=8, max_length=128)
    address: str = Field(min_length=3, max_length=255)
    city: str = Field(min_length=2, max_length=100)
    state: str = Field(min_length=2, max_length=100)
    pin_code: str = Field(min_length=4, max_length=20)
    business_category: str | None = None
    fssai_number_masked: str | None = None
    registration_number_masked: str | None = None
    darpan_id_masked: str | None = None
    beneficiaries_served: int = 0
    daily_requirement_kg: float = 0.0
    max_capacity_kg: float = 0.0
    refrigeration_available: bool = False
    onboarding_type: str = "INDIVIDUAL"
    vehicle_type: str | None = None
    vehicle_reg_masked: str | None = None
    licence_number_masked: str | None = None
    vehicle_capacity_kg: float = 40.0
    insulated_carrier: bool = False


class LoginRequest(BaseModel):
    identifier: str = Field(min_length=3, max_length=190)
    password: str = Field(min_length=1, max_length=128)
    otp_code: str | None = Field(default=None, max_length=8)


class RefreshRequest(BaseModel):
    refresh_token: str | None = None


class TokenResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    user: dict[str, Any]


class VerifyOTPRequest(BaseModel):
    otp: str = Field(min_length=4, max_length=8)


class ForgotPasswordRequest(BaseModel):
    identifier: str


class ResetPasswordRequest(BaseModel):
    token: str
    new_password: str = Field(min_length=8, max_length=128)


# --- VERIFICATION ---
class VerificationReviewAction(BaseModel):
    status: Literal[
        "PENDING",
        "UNDER_REVIEW",
        "ADDITIONAL_DOCUMENTS_REQUIRED",
        "VERIFIED",
        "REJECTED",
        "SUSPENDED",
        "EXPIRED",
    ]
    reason: str | None = None
    internal_notes: str | None = None


class DocumentSubmitRequest(BaseModel):
    label: str = Field(min_length=2, max_length=120)
    category: str = Field(min_length=2, max_length=80)
    masked_ref: str = Field(min_length=3, max_length=100)
    original_filename: str = Field(min_length=2, max_length=255)
    expires_at: datetime | None = None


# --- DONATIONS ---
class SafetyChecklistIn(BaseModel):
    freshly_prepared_or_unexpired: bool = False
    proper_temperature_maintained: bool = False
    clean_sealed_packaging: bool = False
    allergens_labeled: bool = False
    no_contamination_observed: bool = False


class DonationCreateRequest(BaseModel):
    title: str = Field(min_length=3, max_length=200)
    category_name: str = "Prepared Meals"
    description: str | None = None
    quantity: float = Field(gt=0)
    quantity_unit: str = "kg"
    quantity_kg: float = Field(gt=0)
    estimated_servings: int = Field(gt=0)
    prepared_at: datetime | None = None
    safe_use_deadline: datetime
    pickup_start: datetime
    pickup_deadline: datetime
    storage_condition: str = "Hot (>60°C)"
    temperature_note: str | None = None
    packaging_info: str | None = None
    handling_instructions: str | None = None
    dietary_tags: list[str] = Field(default_factory=list)
    pickup_address: str | None = None
    pickup_city: str | None = None
    image_url: str | None = None
    as_draft: bool = False
    safety_check: SafetyChecklistIn = Field(default_factory=SafetyChecklistIn)


class DonationCancelRequest(BaseModel):
    reason: str = "Cancelled by donor"


class DonationUpdateRequest(BaseModel):
    title: str | None = Field(default=None, min_length=3, max_length=200)
    description: str | None = None
    quantity: float | None = Field(default=None, gt=0)
    quantity_kg: float | None = Field(default=None, gt=0)
    estimated_servings: int | None = Field(default=None, gt=0)
    pickup_start: datetime | None = None
    pickup_deadline: datetime | None = None
    safe_use_deadline: datetime | None = None
    storage_condition: str | None = None
    temperature_note: str | None = None
    packaging_info: str | None = None
    handling_instructions: str | None = None
    dietary_tags: list[str] | None = None


class AdminSettingsUpdateRequest(BaseModel):
    settings: dict[str, Any]


# --- CLAIMS & REQUESTS ---
class ClaimCreateRequest(BaseModel):
    donation_id: str
    claimed_quantity_kg: float | None = Field(default=None, gt=0)
    needs_delivery_partner: bool = True
    notes: str | None = None


class FoodRequestCreate(BaseModel):
    title: str = Field(min_length=3, max_length=180)
    category_name: str = "Prepared Meals"
    quantity_kg: float = Field(gt=0)
    beneficiaries_count: int = Field(gt=0)
    required_by: datetime
    urgency: Literal["NORMAL", "URGENT", "CRITICAL"] = "NORMAL"
    delivery_preference: str = "DELIVERY_PARTNER"


# --- DELIVERY ---
class DeliveryStatusUpdateRequest(BaseModel):
    status: Literal[
        "ACCEPTED",
        "PICKUP_PENDING",
        "PICKED_UP",
        "IN_TRANSIT",
        "DELIVERED",
        "FAILED",
        "CANCELLED",
    ]
    otp: str | None = None
    note: str | None = None


class DeliveryLocationUpdateRequest(BaseModel):
    latitude: float = Field(ge=-90, le=90)
    longitude: float = Field(ge=-180, le=180)
    note: str | None = None


# --- INVENTORY & DISTRIBUTION ---
class InventoryCreateRequest(BaseModel):
    title: str = Field(min_length=2, max_length=180)
    category_name: str = "Packaged Food"
    received_quantity_kg: float = Field(gt=0)
    use_by_date: datetime
    storage_location: str = "Dry Pantry"
    donation_id: str | None = None


class DistributionCreateRequest(BaseModel):
    inventory_id: str
    quantity_kg: float = Field(gt=0)
    beneficiaries_count: int = Field(gt=0)
    location: str = Field(min_length=2, max_length=200)
    notes: str | None = None


# --- COMPLAINTS & SUPPORT ---
class ComplaintCreateRequest(BaseModel):
    complaint_type: str = Field(min_length=3, max_length=80)
    target_user_id: str | None = None
    donation_id: str | None = None
    description: str = Field(min_length=5)


class ComplaintUpdateRequest(BaseModel):
    status: Literal["OPEN", "INVESTIGATING", "RESOLVED", "DISMISSED"]
    admin_notes: str | None = None
