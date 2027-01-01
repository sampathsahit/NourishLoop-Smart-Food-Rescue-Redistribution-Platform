"""Optional Redis Pub/Sub & rate-limit adapter with graceful MySQL-first fallback."""
import json
import logging
from typing import Any

from app.core.config import get_settings

logger = logging.getLogger("nourishloop.redis")

_redis_client: Any = None
_redis_checked = False


def get_redis_client() -> Any | None:
    """Returns a Redis client only when REDIS_URL is configured and reachable."""
    global _redis_client, _redis_checked
    if _redis_checked:
        return _redis_client
    _redis_checked = True
    url = get_settings().REDIS_URL.strip()
    if not url:
        return None
    try:
        import redis  # optional dependency, only imported when REDIS_URL is set

        client = redis.from_url(url, decode_responses=True, socket_connect_timeout=2, socket_timeout=2)
        client.ping()
        _redis_client = client
        logger.info("Connected to Redis Pub/Sub.")
    except Exception as exc:
        logger.warning("Redis unavailable (%s); continuing safely with MySQL-only mode.", type(exc).__name__)
        _redis_client = None
    return _redis_client


def publish_event(channel: str, payload: dict[str, Any]) -> bool:
    client = get_redis_client()
    if not client:
        return False
    try:
        client.publish(channel, json.dumps(payload, default=str))
        return True
    except Exception:
        return False


def check_rate_limit(key: str, limit: int, window_seconds: int) -> bool:
    """Returns True if allowed. Fails open safely when Redis is unavailable."""
    client = get_redis_client()
    if not client:
        return True
    try:
        current = client.incr(key)
        if current == 1:
            client.expire(key, window_seconds)
        return int(current) <= limit
    except Exception:
        return True
