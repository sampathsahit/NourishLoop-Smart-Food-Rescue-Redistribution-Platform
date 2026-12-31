"""Secure one-time CLI script to bootstrap the initial Admin account in nourishloop_db."""
import os
from getpass import getpass
from pathlib import Path

from dotenv import load_dotenv
from sqlalchemy import select

from app.core.security import hash_password
from app.database.connection import SessionLocal
from app.models.auth import Role, User, UserProfile
from app.routes.auth import ensure_roles_seeded

load_dotenv(Path(__file__).resolve().parent / ".env")


def main() -> None:
    email = os.getenv("BOOTSTRAP_ADMIN_EMAIL") or input("Admin email: ").strip()
    password = os.getenv("BOOTSTRAP_ADMIN_PASSWORD")
    if not password or password == "CHANGE_ME_BEFORE_BOOTSTRAPPING":
        password = getpass("Admin password (hidden): ")
    if len(password) < 8:
        raise SystemExit("Password must be at least 8 characters.")

    with SessionLocal() as db:
        ensure_roles_seeded(db)
        existing = db.execute(select(User).where(User.email == email.lower())).scalar_one_or_none()
        if existing:
            print("Admin account already exists. No changes made.")
            return
        admin_role = db.execute(select(Role).where(Role.name == "admin")).scalar_one()
        admin = User(
            email=email.lower(),
            password_hash=hash_password(password),
            role_id=admin_role.id,
            verification_status="VERIFIED",
            email_verified=True,
            phone_verified=True,
        )
        db.add(admin)
        db.flush()
        db.add(UserProfile(user_id=admin.id, full_name="NourishLoop Administrator"))
        db.commit()
        print(f"Created admin account: {email}")


if __name__ == "__main__":
    main()
