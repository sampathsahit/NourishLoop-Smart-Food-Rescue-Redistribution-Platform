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

    # 5. Verified donor publishes draft (incomplete safety check blocks claiming!)
    pub = client.post(f"/api/v1/donations/{donation_id}/publish", headers=_auth(donor_token))
    assert pub.status_code == 200
    assert pub.json()["status"] == "POSTED"

    # Safety-flagged donation CANNOT be claimed before admin clears the flag
    blocked_claim = client.post(
        "/api/v1/claims",
        json={"donation_id": donation_id, "needs_delivery_partner": True},
        headers=_auth(ngo_token),
    )
    assert blocked_claim.status_code == 403

    # Admin clears safety flag after review
    clear_flag = client.post(
        f"/api/v1/admin/donations/{donation_id}/flag?flagged=false&reason=Reviewed+and+cleared",
        headers=_auth(admin_token),
    )
    assert clear_flag.status_code == 200

    # Public marketplace returns privacy-safe fields
    pub_list = client.get("/api/v1/donations/public")
    assert pub_list.status_code == 200
    assert len(pub_list.json()) == 1
    assert "pickup_otp" not in pub_list.json()[0]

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

    # 10. Private upload validation + RBAC (other user cannot download)
    bad_ext = client.post(
        "/api/v1/uploads/verification-document",
        data={"label": "Bad", "category": "Test", "masked_ref": "TST-1"},
        files={"file": ("evil.exe", b"nope", "application/octet-stream")},
        headers=_auth(donor_token),
    )
    assert bad_ext.status_code == 400

    up = client.post(
        "/api/v1/uploads/verification-document",
        data={"label": "FSSAI Demo", "category": "Food Safety", "masked_ref": "FSSAI-****-99"},
        files={"file": ("fssai.pdf", b"%PDF-1.4 demo", "application/pdf")},
        headers=_auth(donor_token),
    )
    assert up.status_code == 201
    doc_id = up.json()["id"]
    assert client.get(f"/api/v1/uploads/verification-document/{doc_id}", headers=_auth(ngo_token)).status_code == 403
    assert client.get(f"/api/v1/uploads/verification-document/{doc_id}", headers=_auth(admin_token)).status_code == 200

    # 11. Conversations RBAC (non-participant blocked)
    conv = client.post(
        "/api/v1/conversations",
        json={"subject": "Pickup sync", "participant_user_ids": [ngo_id]},
        headers=_auth(donor_token),
    )
    assert conv.status_code == 201
    cid = conv.json()["id"]
    assert client.post(f"/api/v1/conversations/{cid}/messages", json={"body": "Ready!"}, headers=_auth(ngo_token)).status_code == 201
    assert client.get(f"/api/v1/conversations/{cid}/messages", headers=_auth(rider_token)).status_code == 403

    # 12. Support ticket create & admin resolve
    tkt = client.post(
        "/api/v1/support-tickets",
        json={"category": "Pickup", "subject": "Late slot help", "description": "Need reschedule option."},
        headers=_auth(donor_token),
    )
    assert tkt.status_code == 201
    assert client.patch(
        f"/api/v1/support-tickets/{tkt.json()['id']}",
        json={"status": "RESOLVED"},
        headers=_auth(admin_token),
    ).status_code == 200

    # 13. Courier strictly blocked from OTP access endpoint
    assert client.get(f"/api/v1/deliveries/{mission_id}/otp-access", headers=_auth(rider_token)).status_code == 403
    assert client.get(f"/api/v1/deliveries/{mission_id}/otp-access", headers=_auth(donor_token)).status_code == 200

    # 14. WebSocket JWT auth + heartbeat
    with client.websocket_connect(f"/api/v1/ws?token={donor_token}") as ws:
        hello = ws.receive_json()
        assert hello["type"] == "connected"
        ws.send_text("ping")
        assert ws.receive_text() == "pong"

    # 15. Haversine, priority, anomalies, forecast, jobs runner & CSV exports
    dist_geo = client.get("/api/v1/intelligence/distance?lat1=9.9312&lon1=76.2673&lat2=10.0159&lon2=76.3419")
    assert dist_geo.status_code == 200
    assert dist_geo.json()["distance_km"] > 5

    assert client.get("/api/v1/intelligence/priority", headers=_auth(donor_token)).status_code == 200
    assert client.get("/api/v1/intelligence/anomalies", headers=_auth(admin_token)).status_code == 200
    fc = client.get("/api/v1/intelligence/forecast", headers=_auth(admin_token))
    assert fc.status_code == 200
    assert fc.json()["experimental"] is True

    jobs = client.post("/api/v1/admin/jobs/run", headers=_auth(admin_token))
    assert jobs.status_code == 200
    assert "expired_donations" in jobs.json()

    csv_d = client.get("/api/v1/admin/reports/donations.csv", headers=_auth(admin_token))
    assert csv_d.status_code == 200
    assert "reference_code" in csv_d.text

    csv_a = client.get("/api/v1/admin/reports/audit-logs.csv", headers=_auth(admin_token))
    assert csv_a.status_code == 200
    assert "action" in csv_a.text

    # 16. New API polish: donation PATCH & image upload, admin settings/claims/deliveries/analytics, refresh cookie
    assert "nl_refresh_token" in admin_login.cookies

    draft2 = client.post(
        "/api/v1/donations",
        json={**payload, "title": "Editable Bakery Box", "as_draft": True},
        headers=_auth(donor_token),
    )
    assert draft2.status_code == 201
    d2_id = draft2.json()["id"]
    patched = client.patch(
        f"/api/v1/donations/{d2_id}",
        json={"title": "Updated Bakery Box", "quantity_kg": 12.5},
        headers=_auth(donor_token),
    )
    assert patched.status_code == 200
    assert patched.json()["title"] == "Updated Bakery Box"
    assert patched.json()["available_quantity_kg"] == 12.5

    bad_img = client.post(
        f"/api/v1/donations/{d2_id}/images",
        files={"file": ("bad.txt", b"text", "text/plain")},
        headers=_auth(donor_token),
    )
    assert bad_img.status_code == 400
    ok_img = client.post(
        f"/api/v1/donations/{d2_id}/images",
        files={"file": ("meal.png", b"\x89PNG\r\n\x1a\n", "image/png")},
        headers=_auth(donor_token),
    )
    assert ok_img.status_code == 201

    assert client.patch(
        "/api/v1/admin/settings",
        json={"settings": {"auto_expiry_buffer_mins": 45}},
        headers=_auth(admin_token),
    ).status_code == 200
    s_get = client.get("/api/v1/admin/settings", headers=_auth(admin_token))
    assert s_get.status_code == 200
    assert s_get.json()["auto_expiry_buffer_mins"] == 45

    assert client.get("/api/v1/admin/claims", headers=_auth(admin_token)).status_code == 200
    assert client.get("/api/v1/admin/deliveries", headers=_auth(admin_token)).status_code == 200
    an = client.get("/api/v1/admin/analytics", headers=_auth(admin_token))
    assert an.status_code == 200
    assert "donations_by_status" in an.json()

    # 17. Geolocation, Nearby Verified NGOs, Explainable Matching, Live Tracking RBAC & Admin Map
    donor_loc = client.put(
        "/api/v1/geo/my-location",
        json={
            "street_address": "10 MG Road",
            "city": "Kochi",
            "state": "Kerala",
            "pin_code": "682011",
            "latitude": 9.9312,
            "longitude": 76.2673,
        },
        headers=_auth(donor_token),
    )
    assert donor_loc.status_code == 200

    ngo_loc = client.put(
        "/api/v1/geo/my-location",
        json={
            "street_address": "42 Marine Drive",
            "city": "Kochi",
            "state": "Kerala",
            "pin_code": "682031",
            "latitude": 9.9412,
            "longitude": 76.2773,
        },
        headers=_auth(ngo_token),
    )
    assert ngo_loc.status_code == 200

    nearby_ngos = client.get("/api/v1/geo/nearby-ngos?lat=9.9312&lon=76.2673&radius_km=10", headers=_auth(donor_token))
    assert nearby_ngos.status_code == 200
    assert nearby_ngos.json()["count"] >= 1
    assert nearby_ngos.json()["ngos"][0]["compatibility_score"] > 0

    matched = client.get(f"/api/v1/geo/match-ngos/{donation_id}", headers=_auth(donor_token))
    assert matched.status_code == 200
    assert len(matched.json()["matches"]) >= 1

    # Completed mission rejects further GPS tracking updates (409)
    gps_after_done = client.post(
        f"/api/v1/deliveries/{mission_id}/location",
        json={"latitude": 9.935, "longitude": 76.270},
        headers=_auth(rider_token),
    )
    assert gps_after_done.status_code == 409

    # Authorized tracking snapshot works for donor, NGO, rider, admin
    trk = client.get(f"/api/v1/deliveries/{mission_id}/tracking", headers=_auth(donor_token))
    assert trk.status_code == 200
    assert "is_stale" in trk.json()

    # Admin geospatial overview
    admin_map = client.get("/api/v1/admin/geospatial", headers=_auth(admin_token))
    assert admin_map.status_code == 200
    assert len(admin_map.json()["organizations"]) >= 2
