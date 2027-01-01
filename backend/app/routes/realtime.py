from collections import defaultdict

import jwt
from fastapi import APIRouter, Query, WebSocket, WebSocketDisconnect

from app.core.security import decode_access_token

router = APIRouter(tags=["Real-Time WebSockets"])


class ConnectionManager:
    """In-process WebSocket connection hub; fan-out plugs into Redis Pub/Sub when REDIS_URL is set."""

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


ws_manager = ConnectionManager()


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
