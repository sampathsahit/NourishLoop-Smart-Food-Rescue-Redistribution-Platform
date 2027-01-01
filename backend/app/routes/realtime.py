import asyncio
import json
import logging
from collections import defaultdict

import jwt
from fastapi import APIRouter, Query, WebSocket, WebSocketDisconnect

from app.core.config import get_settings
from app.core.security import decode_access_token

logger = logging.getLogger("nourishloop.realtime")
REDIS_EVENTS_CHANNEL = "nourishloop_events"
router = APIRouter(tags=["Real-Time WebSockets"])


class ConnectionManager:
    """In-process WebSocket connection hub; fans out across workers via Redis Pub/Sub when REDIS_URL is set."""

    def __init__(self) -> None:
        self._by_user: dict[str, set[WebSocket]] = defaultdict(set)
        self._by_role: dict[str, set[WebSocket]] = defaultdict(set)

    async def connect(self, user_id: str, role: str, ws: WebSocket) -> None:
        await ws.accept()
        self._by_user[user_id].add(ws)
        self._by_role[role].add(ws)

    def disconnect(self, user_id: str, role: str, ws: WebSocket) -> None:
        self._by_user[user_id].discard(ws)
        self._by_role[role].discard(ws)

    async def send_to_user(self, user_id: str, event: dict) -> None:
        for ws in list(self._by_user.get(user_id, ())):
            try:
                await ws.send_json(event)
            except Exception:
                self._by_user[user_id].discard(ws)

    async def send_to_role(self, role: str, event: dict) -> None:
        for ws in list(self._by_role.get(role, ())):
            try:
                await ws.send_json(event)
            except Exception:
                self._by_role[role].discard(ws)

    async def broadcast_event(self, event: dict) -> None:
        user_target = event.get("user_target_id")
        role_target = event.get("role_target")
        if user_target:
            await self.send_to_user(str(user_target), event)
        elif role_target and str(role_target).upper() != "ALL":
            await self.send_to_role(str(role_target).lower(), event)
        else:
            seen: set[int] = set()
            for sockets in list(self._by_user.values()):
                for ws in list(sockets):
                    if id(ws) in seen:
                        continue
                    seen.add(id(ws))
                    try:
                        await ws.send_json(event)
                    except Exception:
                        sockets.discard(ws)


ws_manager = ConnectionManager()


async def run_redis_pubsub_listener(stop_event: asyncio.Event) -> None:
    """Subscribes to REDIS_EVENTS_CHANNEL when REDIS_URL is configured; exits quietly in MySQL-only mode."""
    url = get_settings().REDIS_URL.strip()
    if not url:
        return
    try:
        import redis.asyncio as aioredis

        client = aioredis.from_url(url, decode_responses=True)
        pubsub = client.pubsub()
        await pubsub.subscribe(REDIS_EVENTS_CHANNEL)
        logger.info("Subscribed WebSocket hub to Redis channel '%s'.", REDIS_EVENTS_CHANNEL)
        while not stop_event.is_set():
            msg = await pubsub.get_message(ignore_subscribe_messages=True, timeout=1.0)
            if msg and msg.get("data"):
                try:
                    event = json.loads(str(msg["data"]))
                    if isinstance(event, dict):
                        await ws_manager.broadcast_event(event)
                except Exception:
                    pass
            await asyncio.sleep(0.05)
        await pubsub.unsubscribe(REDIS_EVENTS_CHANNEL)
        await client.aclose()
    except Exception as exc:
        logger.warning("Redis Pub/Sub listener inactive (%s); using MySQL-only mode.", type(exc).__name__)


@router.websocket("/ws")
async def websocket_endpoint(ws: WebSocket, token: str = Query(...)):
    try:
        payload = decode_access_token(token)
        user_id = str(payload.get("sub") or "")
        role = str(payload.get("role") or "")
        if not user_id or not role:
            raise jwt.InvalidTokenError("Missing claims")
    except jwt.PyJWTError:
        await ws.close(code=1008)
        return

    await ws_manager.connect(user_id, role, ws)
    try:
        await ws.send_json({"type": "connected", "user_id": user_id, "role": role})
        while True:
            msg = await ws.receive_text()
            if msg == "ping":
                await ws.send_text("pong")
    except WebSocketDisconnect:
        pass
    finally:
        ws_manager.disconnect(user_id, role, ws)
