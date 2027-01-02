import asyncio
import logging
from contextlib import asynccontextmanager

from apscheduler.schedulers.background import BackgroundScheduler
from fastapi import Depends, FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.rate_limit import limiter
from app.database.connection import SessionLocal, get_db
from app.routes import auth, claims, communications, deliveries, donations, geo, intelligence, platform_ops, realtime, uploads, verification
from app.services.jobs import run_all_maintenance_jobs

settings = get_settings()
logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
logger = logging.getLogger("nourishloop")


def _scheduled_tick() -> None:
    try:
        with SessionLocal() as db:
            run_all_maintenance_jobs(db)
    except Exception as exc:
        logger.warning("Scheduled maintenance tick skipped: %s", type(exc).__name__)


@asynccontextmanager
async def lifespan(_: FastAPI):
    scheduler: BackgroundScheduler | None = None
    stop_event = asyncio.Event()
    pubsub_task: asyncio.Task[None] | None = None
    if settings.APP_ENV.lower() != "testing":
        scheduler = BackgroundScheduler()
        scheduler.add_job(_scheduled_tick, "interval", minutes=5, id="nourishloop_maintenance", replace_existing=True)
        scheduler.start()
        logger.info("APScheduler maintenance worker started (every 5 min).")
        if settings.REDIS_URL.strip():
            pubsub_task = asyncio.create_task(realtime.run_redis_pubsub_listener(stop_event))
    try:
        yield
    finally:
        stop_event.set()
        if pubsub_task:
            pubsub_task.cancel()
        if scheduler:
            scheduler.shutdown(wait=False)


app = FastAPI(
    title=settings.APP_NAME,
    version="1.2.0",
    description="NourishLoop — Smart Food Rescue & Redistribution Platform REST API",
    openapi_url=f"{settings.API_V1_PREFIX}/openapi.json",
    docs_url="/docs",
    redoc_url="/redoc",
    lifespan=lifespan,
)
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, exc: Exception):
    if isinstance(exc, HTTPException):
        raise exc
    logger.exception("Unhandled error on %s %s", request.method, request.url.path)
    return JSONResponse(
        status_code=500,
        content={"error": "internal_server_error", "detail": "An unexpected error occurred."},
    )


@app.get("/health", tags=["Health"])
def health():
    return {"status": "ok", "service": settings.APP_NAME, "environment": settings.APP_ENV}


@app.get("/health/ready", tags=["Health"])
def readiness(db: Session = Depends(get_db)):
    try:
        db.execute(text("SELECT 1"))
        return {"status": "ready", "database": "connected"}
    except Exception:
        return JSONResponse(status_code=503, content={"status": "not_ready", "database": "unreachable"})


app.include_router(auth.router, prefix=settings.API_V1_PREFIX)
app.include_router(verification.router, prefix=settings.API_V1_PREFIX)
app.include_router(uploads.router, prefix=settings.API_V1_PREFIX)
app.include_router(donations.router, prefix=settings.API_V1_PREFIX)
app.include_router(claims.router, prefix=settings.API_V1_PREFIX)
app.include_router(deliveries.router, prefix=settings.API_V1_PREFIX)
app.include_router(communications.router, prefix=settings.API_V1_PREFIX)
app.include_router(realtime.router, prefix=settings.API_V1_PREFIX)
app.include_router(intelligence.router, prefix=settings.API_V1_PREFIX)
app.include_router(geo.router, prefix=settings.API_V1_PREFIX)
app.include_router(platform_ops.router, prefix=settings.API_V1_PREFIX)
