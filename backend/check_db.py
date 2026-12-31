"""Read-only connectivity & schema inspection script for existing MySQL database."""
import os
from pathlib import Path
from urllib.parse import quote_plus

from dotenv import load_dotenv
from sqlalchemy import create_engine, inspect, text

load_dotenv(Path(__file__).resolve().parent / ".env")

host = os.getenv("DB_HOST", "localhost")
port = os.getenv("DB_PORT", "3306")
user = os.getenv("DB_USER", "root")
password = os.getenv("DB_PASSWORD", "")
db_name = os.getenv("DB_NAME", "nourishloop_db")

if not password or password == "YOUR_MYSQL_PASSWORD":
    print("STATUS: BLOCKED — Replace YOUR_MYSQL_PASSWORD in backend/.env with your local MySQL password.")
    raise SystemExit(1)

url = f"mysql+pymysql://{quote_plus(user)}:{quote_plus(password)}@{host}:{port}/{quote_plus(db_name)}?charset=utf8mb4"

try:
    engine = create_engine(url, pool_pre_ping=True)
    with engine.connect() as conn:
        version = conn.execute(text("SELECT VERSION()")).scalar()
        current_db = conn.execute(text("SELECT DATABASE()")).scalar()
        inspector = inspect(conn)
        tables = sorted(inspector.get_table_names())
        print(f"STATUS: CONNECTED")
        print(f"MySQL Version: {version}")
        print(f"Database: {current_db}")
        print(f"Existing tables ({len(tables)}): {tables}")
except Exception as exc:
    # Never print the password or full DSN
    print(f"STATUS: FAILED — {type(exc).__name__}: check host/port/user/password/database existence.")
    raise SystemExit(1)
