# NourishLoop — System Architecture & Deployment Guide

## High-Level Architecture

```mermaid
flowchart LR
  FE["React + TypeScript + Vite<br/>(Vercel)"] -->|REST /api/v1| API["FastAPI Backend<br/>(Uvicorn / Docker)"]
  FE <-->|WebSocket /api/v1/ws| API
  API -->|SQLAlchemy 2.0 + Alembic| DB[("MySQL 8+/26<br/>nourishloop_db<br/>66 tables")]
  API -.->|Optional Pub/Sub & Rate Limit| REDIS[("Redis 7<br/>docker-compose.yml")]
  WORKER["backend/run_worker.py<br/>Scheduled Maintenance Jobs"] --> DB
  WORKER -.-> REDIS
  API --> STORAGE[("Private Upload Storage<br/>backend/uploads / S3 / R2")]
```

## Core Database Domains (`nourishloop_db`, 66 tables)

- **Auth & RBAC:** `roles`, `permissions`, `role_permissions`, `users`, `user_profiles`, `user_sessions`, `refresh_tokens`, `email_verifications`, `phone_verifications`, `password_reset_tokens`
- **Organizations:** `organization_types`, `organizations`, `organization_members`, `organization_addresses`, `organization_branches`, `organization_documents`
- **Trust & Safety:** `verification_requests`, `verification_documents`, `verification_reviews`, `verification_history`, `document_expiry_records`, `account_suspensions`, `admin_audit_logs`
- **Donations & Safety:** `food_categories`, `food_allergens`, `food_items`, `pickup_locations`, `donations`, `donation_images`, `donation_allergens`, `donation_safety_checks`, `donation_status_history`
- **Claims & Matching:** `food_requests`, `matching_preferences`, `matching_records`, `donation_claims`, `claim_status_history`
- **Delivery:** `delivery_partners`, `delivery_vehicles`, `delivery_assignments`, `delivery_status_history`, `delivery_locations`, `delivery_proofs`, `delivery_otps`
- **Inventory & Distribution:** `beneficiary_groups`, `inventory_records`, `inventory_movements`, `distribution_records`, `distribution_items`
- **Communication:** `notifications`, `notification_preferences`, `conversations`, `conversation_participants`, `messages`, `support_tickets`, `complaints`, `user_reports`
- **Analytics & Infrastructure:** `impact_records`, `donor_analytics`, `receiver_analytics`, `delivery_analytics`, `platform_analytics`, `platform_settings`, `event_outbox`, `background_jobs`, `alembic_version`

## Local Run

```powershell
# 1. Optional Redis (Pub/Sub + Rate Limiting)
docker compose up -d redis

# 2. FastAPI Backend (MySQL nourishloop_db)
cd backend
.\.venv\Scripts\uvicorn.exe app.main:app --reload --port 8000

# 3. Maintenance Worker (one-shot or scheduled)
.\.venv\Scripts\python.exe run_worker.py

# 4. Pytest Integration Suite
.\.venv\Scripts\python.exe -m pytest -v

# 5. React Frontend
cd ..
npm run dev
```

## Production Deployment Checklist

- **Frontend (Vercel):** Set `VITE_API_BASE_URL` and `VITE_WS_BASE_URL` only (never put DB or JWT secrets in `VITE_*`).
- **Backend (Render / Railway / Docker):** Build from `backend/Dockerfile`, set `APP_ENV=production`, `DEBUG=false`, strong 32+ char `JWT_SECRET_KEY` / `JWT_REFRESH_SECRET_KEY`, hosted MySQL credentials, `CORS_ORIGINS`, and optional `REDIS_URL`.
- **Migrations:** Run `alembic upgrade head` against hosted MySQL before starting traffic.
- **Admin:** Run `python bootstrap_admin.py` once securely.

## Honest Known Limitations

- **Frontend live switch:** `src/services/apiClient.ts` and `src/services/wsClient.ts` are complete and build-verified; `PlatformContext.tsx` still defaults to `localStorage` so the static Vercel frontend remains functional without a hosted backend URL.
- **External Providers:** SMTP/SMS delivery, cloud object storage (S3/R2), live Redis server, and OSRM/Leaflet tile keys require provisioning credentials in production.
- **ML Forecasting:** `GET /api/v1/intelligence/forecast` provides an honest moving-average baseline marked `experimental: true` until sufficient real distribution history (30+ records) is collected.
