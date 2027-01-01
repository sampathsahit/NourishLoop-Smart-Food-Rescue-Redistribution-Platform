"""Standalone CLI worker for scheduled NourishLoop maintenance jobs."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from app.database.connection import SessionLocal
from app.services.jobs import run_all_maintenance_jobs


def main() -> None:
    with SessionLocal() as db:
        results = run_all_maintenance_jobs(db)
        print("Maintenance job summary:", results)


if __name__ == "__main__":
    main()
