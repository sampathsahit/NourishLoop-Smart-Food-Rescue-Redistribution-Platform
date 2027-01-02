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


def set_cached_json(key: str, payload: dict[str, Any] | list[Any], ttl_seconds: int = 300) -> bool:
    client = get_redis_client()
    if not client:
        return False
    try:
        client.setex(key, ttl_seconds, json.dumps(payload, default=str))
        return True
    except Exception:
        return False


def get_cached_json(key: str) -> Any | None:
    client = get_redis_client()
    if not client:
        return None
    try:
        raw = client.get(key)
        return json.loads(raw) if raw else None
    except Exception:
        return None


def geo_add_location(index_key: str, member: str, lat: float, lon: float) -> bool:
    """Store coordinates in Redis GEO (longitude, latitude order per Redis spec)."""
    client = get_redis_client()
    if not client:
        return False
    try:
        client.geoadd(index_key, (lon, lat, member))
        return True
    except Exception:
        return False


def geo_remove_location(index_key: str, member: str) -> bool:
    client = get_redis_client()
    if not client:
        return False
    try:
        client.zrem(index_key, member)
        return True
    except Exception:
        return False


def set_live_driver_location(assignment_id: str, payload: dict[str, Any], ttl_seconds: int = 1800) -> bool:
    return set_cached_json(f"nl:live_loc:{assignment_id}", payload, ttl_seconds=ttl_seconds)


def get_live_driver_location(assignment_id: str) -> dict[str, Any] | None:
    val = get_cached_json(f"nl:live_loc:{assignment_id}")
    return val if isinstance(val, dict) else None


def delete_live_driver_location(assignment_id: str) -> None:
    client = get_redis_client()
    if not client:
        return
    try:
        client.delete(f"nl:live_loc:{assignment_id}")
    except Exception:
        pass
