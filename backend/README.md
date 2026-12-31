# NourishLoop Backend (FastAPI + SQLAlchemy 2.0 + Alembic + MySQL)

Modular monolithic backend connecting to your existing MySQL database **`nourishloop_db`** via dedicated least-privilege account **`nourishloop_user`**.

## 1. Create / Confirm `nourishloop_user` in MySQL Workbench

1. Open **MySQL Workbench** and open your local `root` connection.
2. Paste and execute (replace `STRONG_PASSWORD_HERE` locally — never share it):

```sql
USE nourishloop_db;
CREATE USER IF NOT EXISTS 'nourishloop_user'@'localhost' IDENTIFIED BY 'STRONG_PASSWORD_HERE';
GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER, INDEX, REFERENCES
  ON nourishloop_db.* TO 'nourishloop_user'@'localhost';
FLUSH PRIVILEGES;
SHOW GRANTS FOR 'nourishloop_user'@'localhost';
```

## 2. Configure `backend/.env`

Update `backend/.env`:
```env
DB_HOST=localhost
DB_PORT=3306
DB_USER=nourishloop_user
DB_PASSWORD=<your local nourishloop_user password>
DB_NAME=nourishloop_db
```

Verify connectivity (read-only, never prints passwords):
```powershell
cd backend
.\.venv\Scripts\python.exe check_db.py
```

## 3. Generate & Apply Alembic Migrations

```powershell
.\.venv\Scripts\alembic.exe revision --autogenerate -m "initial nourishloop schema"
.\.venv\Scripts\alembic.exe upgrade head
```

Refresh **Schemas → `nourishloop_db` → Tables** in MySQL Workbench to inspect all normalized tables and foreign keys.

## 4. Bootstrap Admin & Run Server

```powershell
.\.venv\Scripts\python.exe bootstrap_admin.py
.\.venv\Scripts\uvicorn.exe app.main:app --reload --port 8000
```

Swagger UI: `http://localhost:8000/docs`

## 5. Run Automated Tests (Isolated In-Memory Test DB)

```powershell
.\.venv\Scripts\pytest.exe -v
```
