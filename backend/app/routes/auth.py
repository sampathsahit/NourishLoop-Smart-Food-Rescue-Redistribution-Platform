from collections import defaultdict
from datetime import datetime, timedelta, timezone

import jwt
from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from sqlalchemy import or_, select
from sqlalchemy.orm import Session, joinedload

from app.core.config import get_settings
from app.core.permissions import ALL_ROLES, ROLE_DEFAULT_PERMISSIONS
from app.core.rate_limit import limiter
from app.core.security import (
    create_access_token,
    create_refresh_token,
    decode_refresh_token,
    generate_otp,
    hash_password,
    hash_token,
    verify_password,
)
from app.database.connection import get_db
from app.dependencies.auth import get_current_user
from app.models.auth import (
    EmailVerification,
    PasswordResetToken,
    Permission,
    PhoneVerification,
    RefreshToken,
    Role,
    RolePermission,
    User,
    UserProfile,
    UserSession,
)
from app.models.delivery import DeliveryPartner, DeliveryVehicle
from app.models.organization import Organization, OrganizationAddress, OrganizationMember
from app.models.verification import AdminAuditLog, VerificationHistory, VerificationRequest
from app.services.notifications_provider import send_email_if_configured
from app.schemas.common import (
    ForgotPasswordRequest,
    LoginRequest,
    RefreshRequest,
    RegisterRequest,
    ResetPasswordRequest,
    TokenResponse,
    VerifyOTPRequest,
)

router = APIRouter(prefix="/auth", tags=["Authentication"])
REFRESH_COOKIE_NAME = "nl_refresh_token"
_otp_attempts: dict[str, int] = defaultdict(int)


def _set_refresh_cookie(response: Response, refresh_token: str) -> None:
    settings = get_settings()
    response.set_cookie(
        key=REFRESH_COOKIE_NAME,
        value=refresh_token,
        httponly=True,
        secure=settings.is_production,
        samesite="lax",
        max_age=settings.REFRESH_TOKEN_EXPIRE_DAYS * 86400,
        path=f"{settings.API_V1_PREFIX}/auth",
    )


def _is_expired(dt: datetime) -> bool:
    now = datetime.now(timezone.utc)
    val = dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)
    return val <= now


def ensure_roles_seeded(db: Session) -> None:
    for r_name in ALL_ROLES:
        role = db.execute(select(Role).where(Role.name == r_name)).scalar_one_or_none()
        if not role:
            role = Role(name=r_name, description=f"NourishLoop {r_name} role")
            db.add(role)
            db.flush()
        for code in ROLE_DEFAULT_PERMISSIONS.get(r_name, []):
            perm = db.execute(select(Permission).where(Permission.code == code)).scalar_one_or_none()
            if not perm:
                perm = Permission(code=code)
                db.add(perm)
                db.flush()
            exists = db.execute(
                select(RolePermission).where(
                    RolePermission.role_id == role.id,
                    RolePermission.permission_id == perm.id,
                )
            ).scalar_one_or_none()
            if not exists:
                db.add(RolePermission(role_id=role.id, permission_id=perm.id))
    db.commit()


def _serialize_user(user: User) -> dict:
    return {
        "id": user.id,
        "email": user.email,
        "phone": user.phone,
        "role": user.role.name if user.role else "",
        "full_name": user.profile.full_name if user.profile else "",
        "city": user.profile.city if user.profile else None,
        "verification_status": user.verification_status,
        "is_suspended": user.is_suspended,
        "email_verified": user.email_verified,
        "phone_verified": user.phone_verified,
    }


def _issue_session_tokens(db: Session, user: User, request: Request) -> TokenResponse:
    settings = get_settings()
    now = datetime.now(timezone.utc)
    session = UserSession(
        user_id=user.id,
        user_agent=(request.headers.get("user-agent") or "")[:255],
        ip_address=request.client.host if request.client else None,
        expires_at=now + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS),
    )
    db.add(session)
    db.flush()

    access = create_access_token(user.id, user.role.name, session.id)
    refresh, exp = create_refresh_token(user.id, user.role.name, session.id)
    db.add(
        RefreshToken(
            user_id=user.id,
            session_id=session.id,
            token_hash=hash_token(refresh),
            expires_at=exp,
        )
    )
    user.last_login_at = now
    db.commit()
    return TokenResponse(access_token=access, refresh_token=refresh, user=_serialize_user(user))


@router.post("/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
def register(payload: RegisterRequest, request: Request, response: Response, db: Session = Depends(get_db)):
    ensure_roles_seeded(db)

    existing = db.execute(
        select(User).where(or_(User.email == payload.email.lower(), User.phone == payload.phone))
    ).scalar_one_or_none()
    if existing:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Email or phone already registered.")

    role = db.execute(select(Role).where(Role.name == payload.role)).scalar_one()

    user = User(
        email=payload.email.lower(),
        phone=payload.phone,
        password_hash=hash_password(payload.password),
        role_id=role.id,
        verification_status="PENDING",
    )
    db.add(user)
    db.flush()

    db.add(
        UserProfile(
            user_id=user.id,
            full_name=payload.full_name,
            address=payload.address,
            city=payload.city,
            state=payload.state,
            pin_code=payload.pin_code,
        )
    )

    org_id: str | None = None
    if payload.role in ("donor", "receiver"):
        org = Organization(
            name=payload.organization_name,
            role_scope=payload.role,
            business_category=payload.business_category,
            registration_number_masked=payload.registration_number_masked,
            fssai_number_masked=payload.fssai_number_masked,
            darpan_id_masked=payload.darpan_id_masked,
            contact_person=payload.full_name,
            contact_phone=payload.phone,
            contact_email=payload.email.lower(),
            beneficiaries_served=payload.beneficiaries_served,
            daily_requirement_kg=payload.daily_requirement_kg,
            max_capacity_kg=payload.max_capacity_kg,
            refrigeration_available=payload.refrigeration_available,
            verification_status="PENDING",
        )
        db.add(org)
        db.flush()
        org_id = org.id
        db.add(OrganizationMember(organization_id=org.id, user_id=user.id, member_role="owner", is_primary=True))
        db.add(
            OrganizationAddress(
                organization_id=org.id,
                street_address=payload.address,
                city=payload.city,
                state=payload.state,
                pin_code=payload.pin_code,
            )
        )
    elif payload.role == "delivery":
        partner = DeliveryPartner(
            user_id=user.id,
            onboarding_type=payload.onboarding_type,
            service_area=payload.city,
            licence_number_masked=payload.licence_number_masked,
        )
        db.add(partner)
        db.flush()
        db.add(
            DeliveryVehicle(
                partner_id=partner.id,
                vehicle_type=payload.vehicle_type or "Two-Wheeler",
                registration_masked=payload.vehicle_reg_masked or "PENDING",
                capacity_kg=payload.vehicle_capacity_kg,
                insulated_carrier=payload.insulated_carrier,
            )
        )

    v_req = VerificationRequest(
        user_id=user.id,
        organization_id=org_id,
        role_scope=payload.role,
        status="PENDING",
        submitted_at=datetime.now(timezone.utc),
    )
    db.add(v_req)
    db.flush()
    db.add(
        VerificationHistory(
            request_id=v_req.id,
            actor_id=user.id,
            from_status="NOT_SUBMITTED",
            to_status="PENDING",
            note="Initial registration submitted.",
        )
    )
    db.add(
        AdminAuditLog(
            actor_id=user.id,
            action="USER_REGISTERED",
            target_type="user",
            target_id=user.id,
            new_status="PENDING",
            details=f"Registered {payload.role}: {payload.organization_name}",
        )
    )

    # Create simulated OTP records (in production send via email/SMS provider)
    email_otp = generate_otp(6)
    phone_otp = generate_otp(6)
    exp = datetime.now(timezone.utc) + timedelta(minutes=15)
    db.add(EmailVerification(user_id=user.id, otp_hash=hash_token(email_otp), expires_at=exp))
    db.add(PhoneVerification(user_id=user.id, otp_hash=hash_token(phone_otp), expires_at=exp))
    db.commit()

    user = db.execute(
        select(User).options(joinedload(User.role), joinedload(User.profile)).where(User.id == user.id)
    ).scalar_one()
    tok = _issue_session_tokens(db, user, request)
    _set_refresh_cookie(response, tok.refresh_token)
    return tok


@router.post("/login", response_model=TokenResponse)
@limiter.limit("15/minute")
def login(payload: LoginRequest, request: Request, response: Response, db: Session = Depends(get_db)):
    ident = payload.identifier.strip().lower()
    user = db.execute(
        select(User)
        .options(joinedload(User.role), joinedload(User.profile))
        .where(or_(User.email == ident, User.phone == payload.identifier.strip()))
    ).scalar_one_or_none()

    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid credentials.")
    if not user.is_active:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Account is deactivated.")
    settings = get_settings()
    if user.role and user.role.name == "admin" and settings.ADMIN_2FA_CODE_HASH.strip():
        if not payload.otp_code or hash_token(payload.otp_code.strip()) != settings.ADMIN_2FA_CODE_HASH.strip():
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Valid admin 2FA code is required.")
    tok = _issue_session_tokens(db, user, request)
    _set_refresh_cookie(response, tok.refresh_token)
    return tok


@router.post("/refresh", response_model=TokenResponse)
def refresh_tokens(payload: RefreshRequest, request: Request, response: Response, db: Session = Depends(get_db)):
    raw_refresh = payload.refresh_token or request.cookies.get(REFRESH_COOKIE_NAME)
    if not raw_refresh:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Refresh token missing.")
    try:
        decoded = decode_refresh_token(raw_refresh)
    except jwt.PyJWTError:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or expired refresh token.")

    token_h = hash_token(raw_refresh)
    stored = db.execute(select(RefreshToken).where(RefreshToken.token_hash == token_h)).scalar_one_or_none()
    if not stored or stored.is_revoked:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Refresh token revoked or invalid.")

    user = db.execute(
        select(User)
        .options(joinedload(User.role), joinedload(User.profile))
        .where(User.id == decoded["sub"])
    ).scalar_one_or_none()
    if not user or not user.is_active:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User unavailable.")

    # Rotate refresh token
    stored.is_revoked = True
    new_access = create_access_token(user.id, user.role.name, stored.session_id)
    new_refresh, exp = create_refresh_token(user.id, user.role.name, stored.session_id)
    replacement = RefreshToken(
        user_id=user.id,
        session_id=stored.session_id,
        token_hash=hash_token(new_refresh),
        expires_at=exp,
    )
    db.add(replacement)
    db.flush()
    stored.replaced_by_token_id = replacement.id
    db.commit()
    _set_refresh_cookie(response, new_refresh)
    return TokenResponse(access_token=new_access, refresh_token=new_refresh, user=_serialize_user(user))


@router.post("/logout")
def logout(payload: RefreshRequest, request: Request, response: Response, db: Session = Depends(get_db)):
    raw_refresh = payload.refresh_token or request.cookies.get(REFRESH_COOKIE_NAME)
    if raw_refresh:
        token_h = hash_token(raw_refresh)
        stored = db.execute(select(RefreshToken).where(RefreshToken.token_hash == token_h)).scalar_one_or_none()
        if stored:
            stored.is_revoked = True
            sess = db.get(UserSession, stored.session_id)
            if sess:
                sess.is_revoked = True
            db.commit()
    response.delete_cookie(key=REFRESH_COOKIE_NAME, path=f"{get_settings().API_V1_PREFIX}/auth")
    return {"message": "Logged out successfully."}


@router.get("/me")
def me(user: User = Depends(get_current_user)):
    return _serialize_user(user)


@router.post("/verify-email")
def verify_email(payload: VerifyOTPRequest, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    settings = get_settings()
    attempt_key = f"email:{user.id}"
    if _otp_attempts[attempt_key] >= settings.MAX_OTP_ATTEMPTS:
        raise HTTPException(status_code=429, detail="Maximum OTP verification attempts exceeded.")
    rec = db.execute(
        select(EmailVerification)
        .where(EmailVerification.user_id == user.id, EmailVerification.is_used == False)  # noqa: E712
        .order_by(EmailVerification.created_at.desc())
    ).scalars().first()
    if not rec:
        raise HTTPException(status_code=400, detail="No active email verification OTP found.")
    if _is_expired(rec.expires_at):
        raise HTTPException(status_code=400, detail="Email verification OTP has expired.")
    if rec.otp_hash != hash_token(payload.otp):
        _otp_attempts[attempt_key] += 1
        raise HTTPException(status_code=400, detail="Invalid email verification OTP.")
    rec.is_used = True
    user.email_verified = True
    _otp_attempts.pop(attempt_key, None)
    db.commit()
    return {"message": "Email verified."}


@router.post("/verify-phone")
def verify_phone(payload: VerifyOTPRequest, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    settings = get_settings()
    attempt_key = f"phone:{user.id}"
    if _otp_attempts[attempt_key] >= settings.MAX_OTP_ATTEMPTS:
        raise HTTPException(status_code=429, detail="Maximum OTP verification attempts exceeded.")
    rec = db.execute(
        select(PhoneVerification)
        .where(PhoneVerification.user_id == user.id, PhoneVerification.is_used == False)  # noqa: E712
        .order_by(PhoneVerification.created_at.desc())
    ).scalars().first()
    if not rec:
        raise HTTPException(status_code=400, detail="No active phone verification OTP found.")
    if _is_expired(rec.expires_at):
        raise HTTPException(status_code=400, detail="Phone verification OTP has expired.")
    if rec.otp_hash != hash_token(payload.otp):
        _otp_attempts[attempt_key] += 1
        raise HTTPException(status_code=400, detail="Invalid phone verification OTP.")
    rec.is_used = True
    user.phone_verified = True
    _otp_attempts.pop(attempt_key, None)
    db.commit()
    return {"message": "Phone verified."}


@router.post("/forgot-password")
@limiter.limit("10/minute")
def forgot_password(payload: ForgotPasswordRequest, request: Request, db: Session = Depends(get_db)):
    ident = payload.identifier.strip().lower()
    user = db.execute(select(User).where(or_(User.email == ident, User.phone == payload.identifier.strip()))).scalar_one_or_none()
    if user:
        raw_token = generate_otp(6)
        db.add(
            PasswordResetToken(
                user_id=user.id,
                token_hash=hash_token(raw_token),
                expires_at=datetime.now(timezone.utc) + timedelta(minutes=20),
            )
        )
        db.commit()
        send_email_if_configured(
            user.email,
            "NourishLoop Password Reset Code",
            f"Your password reset code is: {raw_token}\nThis code expires in 20 minutes.",
        )
    # Always return generic message to avoid user enumeration
    return {"message": "If an account exists, a password reset code has been generated (email delivery requires SMTP configuration)."}


@router.post("/reset-password")
def reset_password(payload: ResetPasswordRequest, db: Session = Depends(get_db)):
    settings = get_settings()
    attempt_key = f"reset:{payload.token[:12]}"
    if _otp_attempts[attempt_key] >= settings.MAX_OTP_ATTEMPTS:
        raise HTTPException(status_code=429, detail="Maximum reset attempts exceeded.")
    token_h = hash_token(payload.token)
    rec = db.execute(
        select(PasswordResetToken).where(
            PasswordResetToken.token_hash == token_h,
            PasswordResetToken.is_used == False,  # noqa: E712
        )
    ).scalar_one_or_none()
    if not rec:
        _otp_attempts[attempt_key] += 1
        raise HTTPException(status_code=400, detail="Invalid or already-used reset token.")
    if _is_expired(rec.expires_at):
        raise HTTPException(status_code=400, detail="Password reset token has expired.")
    user = db.get(User, rec.user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found.")
    user.password_hash = hash_password(payload.new_password)
    rec.is_used = True
    _otp_attempts.pop(attempt_key, None)
    db.commit()
    return {"message": "Password updated successfully."}
