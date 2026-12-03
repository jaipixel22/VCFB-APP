"""WebSocket fan-out, scoped by 4-digit room code."""

from __future__ import annotations

import asyncio
from collections import defaultdict
from typing import Any, Optional

from fastapi import WebSocket


class ConnectionManager:
    """Keeps TV sockets grouped by room and broadcasts only to the right box."""

    def __init__(self) -> None:
        self._rooms: dict[str, set[WebSocket]] = defaultdict(set)
        self._all: set[WebSocket] = set()
        self._lock = asyncio.Lock()

    async def connect(self, websocket: WebSocket, room: Optional[str]) -> None:
        await websocket.accept()
        async with self._lock:
            if room:
                self._rooms[room].add(websocket)
            else:
                self._all.add(websocket)

    async def disconnect(self, websocket: WebSocket, room: Optional[str]) -> None:
        async with self._lock:
            if room and room in self._rooms:
                self._rooms[room].discard(websocket)
                if not self._rooms[room]:
                    self._rooms.pop(room, None)
            self._all.discard(websocket)

    async def _send(self, websocket: WebSocket, message: dict[str, Any]) -> bool:
        try:
            await websocket.send_json(message)
            return True
        except Exception:
            return False

    async def broadcast(self, room: str, message: dict[str, Any]) -> int:
        """Send a message to every socket of a room (and global listeners)."""
        async with self._lock:
            targets = set(self._rooms.get(room, set())) | set(self._all)

        if not targets:
            return 0

        results = await asyncio.gather(*(self._send(socket, message) for socket in targets))
        return sum(1 for delivered in results if delivered)


manager = ConnectionManager()
