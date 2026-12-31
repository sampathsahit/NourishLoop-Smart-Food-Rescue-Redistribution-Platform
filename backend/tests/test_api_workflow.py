from datetime import datetime, timedelta, timezone

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.core.security import hash_password
from app.database.base import Base
from app.database.connection import get_db
from app.main import app
from app.models.auth import Role, User, UserProfile
from app.routes.auth import ensure_roles_seeded

# Isolated in-memory DB strictly for automated Pytest verification (never touches nourishloop_db)
TEST_ENGINE = create_engine(
    "sqlite+pysqlite:///:memory:",
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)
TestingSessionLocal = sessionmaker(bind=TEST_ENGINE, autoflush=False, autocommit=False, expire_on_commit=False)


def override_get_db():
    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.close()


app.dependency_overrides[get_db] = override_get_db


@pytest.fixture()
def client():
    Base.metadata.drop_all(bind=TEST_ENGINE)
    Base.metadata.create_all(bind=TEST_ENGINE)
    with TestingSessionLocal() as db:
        ensure_roles_seeded(db)
        admin_role = db.query(Role).filter_by(name="admin").one()
        admin = User(
            email="admin@nourishloop.example.com",
            phone="+910000000001",
            password_hash=hash_password("StrongAdminPass!1"),
            role_id=admin_role.id,
            verification_status="VERIFIED",
            email_verified=True,
            phone_verified=True,
        )
        db.add(admin)
        db.flush()
        db.add(UserProfile(user_id=admin.id, full_name="Test Admin"))
        db.commit()
    with TestClient(app) as tc:
        yield tc


def _register(client: TestClient, role: str, email: str, phone: str, org: str):
    return client.post(
        "/api/v1/auth/register",
        json={
            "role": role,
            "full_name": f"{org} Lead",
            "organization_name": org,
            "email": email,
            "phone": phone,
            "password": "SafePassword!123",
            "address": "12 Test Avenue",
            "city": "Kochi",
            "state": "Kerala",
            "pin_code": "682011",
        },
    )


def _auth(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def test_health_and_public_admin_register_blocked(client: TestClient):
    assert client.get("/health").status_code == 200
    bad = _register(client, "admin", "bad@nourishloop.example.com", "+919999900000", "Fake Admin")
    assert bad.status_code == 422


def test_full_food_rescue_workflow_and_business_rules(client: TestClient):
    # 1. Register donor, receiver, courier
    donor_res = _register(client, "donor", "donor@nourishloop.example.com", "+919800000001", "Emerald Test Bistro")
    assert donor_res.status_code == 201
    donor_token = donor_res.json()["access_token"]
    donor_id = donor_res.json()["user"]["id"]

    ngo_res = _register(client, "receiver", "ngo@nourishloop.example.com", "+919800000002", "Hope Test Trust")
    assert ngo_res.status_code == 201
    ngo_token = ngo_res.json()["access_token"]
    ngo_id = ngo_res.json()["user"]["id"]

    rider_res = _register(client, "delivery", "rider@nourishloop.example.com", "+919800000003", "Fast Test Rider")
    assert rider_res.status_code == 201
    rider_token = rider_res.json()["access_token"]
    rider_id = rider_res.json()["user"]["id"]

    # 2. RBAC: Donor cannot access admin dashboard
    assert client.get("/api/v1/admin/dashboard", headers=_auth(donor_token)).status_code == 403

    # 3. Unverified donor blocked from publishing active donation, allowed to save draft
    now = datetime.now(timezone.utc)
    payload = {
        "title": "Fresh Rice & Curry Trays",
        "category_name": "Prepared Meals",
        "quantity": 20,
        "quantity_unit": "kg",
        "quantity_kg": 20,
        "estimated_servings": 56,
        "safe_use_deadline": (now + timedelta(hours=5)).isoformat(),
        "pickup_start": now.isoformat(),
        "pickup_deadline": (now + timedelta(hours=4)).isoformat(),
        "storage_condition": "Hot (>60°C)",
        "as_draft": False,
        "safety_check": {
            "freshly_prepared_or_unexpired": True,
            "proper_temperature_maintained": True,
            "clean_sealed_packaging": True,
            "allergens_labeled": True,
            "no_contamination_observed": False,  # triggers review warning
        },
    }
    assert client.post("/api/v1/donations", json=payload, headers=_auth(donor_token)).status_code == 403
    payload["as_draft"] = True
    draft_res = client.post("/api/v1/donations", json=payload, headers=_auth(donor_token))
    assert draft_res.status_code == 201
    donation_id = draft_res.json()["id"]
    assert draft_res.json()["flagged_for_review"] is True

    # 4. Admin login & verify all 3 accounts (+ mandatory reason check on reject)
    admin_login = client.post("/api/v1/auth/login", json={"identifier": "admin@nourishloop.example.com", "password": "StrongAdminPass!1"})
    assert admin_login.status_code == 200
    admin_token = admin_login.json()["access_token"]

    reqs = client.get("/api/v1/verification/admin/requests", headers=_auth(admin_token)).json()
    assert len(reqs) == 3

    # Rejection without reason must fail
    first_req_id = reqs[0]["id"]
    assert client.post(
        f"/api/v1/verification/admin/requests/{first_req_id}/review",
        json={"status": "REJECTED"},
        headers=_auth(admin_token),
    ).status_code == 400

    for uid in (donor_id, ngo_id, rider_id):
        req = next(r for r in reqs if r["user_id"] == uid)
        ok = client.post(
            f"/api/v1/verification/admin/requests/{req['id']}/review",
            json={"status": "VERIFIED", "internal_notes": "All docs validated."},
            headers=_auth(admin_token),
        )
        assert ok.status_code == 200

    # Refresh token rotation check
    ref = client.post("/api/v1/auth/refresh", json={"refresh_token": donor_res.json()["refresh_token"]})
    assert ref.status_code == 200
    # Reusing rotated token must fail
    assert client.post("/api/v1/auth/refresh", json={"refresh_token": donor_res.json()["refresh_token"]}).status_code == 401

    # 5. Verified donor publishes draft
    pub = client.post(f"/api/v1/donations/{donation_id}/publish", headers=_auth(donor_token))
    assert pub.status_code == 200
    assert pub.json()["status"] == "POSTED"

    # 6. Verified NGO claims donation -> mission created + OTPs generated
    claim_res = client.post(
        "/api/v1/claims",
        json={"donation_id": donation_id, "needs_delivery_partner": True},
        headers=_auth(ngo_token),
    )
    assert claim_res.status_code == 201
    mission_id = claim_res.json()["mission_id"]
    pickup_otp = claim_res.json()["pickup_otp_dev_only"]
    dropoff_otp = claim_res.json()["dropoff_otp_dev_only"]

    # Double-claim blocked
    dup_claim = client.post(
        "/api/v1/claims",
        json={"donation_id": donation_id, "needs_delivery_partner": True},
        headers=_auth(ngo_token),
    )
    assert dup_claim.status_code == 409

    # 7. Courier accepts mission, enforces pickup & dropoff OTPs
    acc = client.post(f"/api/v1/deliveries/{mission_id}/accept", headers=_auth(rider_token))
    assert acc.status_code == 200

    bad_pickup = client.post(
        f"/api/v1/deliveries/{mission_id}/status",
        json={"status": "PICKED_UP", "otp": "0000"},
        headers=_auth(rider_token),
    )
    assert bad_pickup.status_code == 400

    ok_pickup = client.post(
        f"/api/v1/deliveries/{mission_id}/status",
        json={"status": "PICKED_UP", "otp": pickup_otp},
        headers=_auth(rider_token),
    )
    assert ok_pickup.status_code == 200

    ok_drop = client.post(
        f"/api/v1/deliveries/{mission_id}/status",
        json={"status": "DELIVERED", "otp": dropoff_otp},
        headers=_auth(rider_token),
    )
    assert ok_drop.status_code == 200

    # 8. Inventory auto-created & over-distribution blocked
    inv = client.get("/api/v1/inventory", headers=_auth(ngo_token)).json()
    assert len(inv) == 1
    assert inv[0]["remaining_quantity_kg"] == 20

    over = client.post(
        "/api/v1/distributions",
        json={"inventory_id": inv[0]["id"], "quantity_kg": 999, "beneficiaries_count": 100, "location": "Hall A"},
        headers=_auth(ngo_token),
    )
    assert over.status_code == 400

    dist_ok = client.post(
        "/api/v1/distributions",
        json={"inventory_id": inv[0]["id"], "quantity_kg": 20, "beneficiaries_count": 50, "location": "Hall A"},
        headers=_auth(ngo_token),
    )
    assert dist_ok.status_code == 201
    assert dist_ok.json()["remaining_quantity_kg"] == 0

    # 9. Admin audit logs recorded actions
    logs = client.get("/api/v1/verification/admin/audit-logs", headers=_auth(admin_token)).json()
    assert len(logs) >= 6
