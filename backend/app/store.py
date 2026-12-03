"""Small SQLite persistence layer for the active WOD of each room."""

from __future__ import annotations

import json
import sqlite3
import threading
from datetime import datetime, timezone
from typing import Any, Optional

from .config import DB_PATH

_LOCK = threading.Lock()
_INITIALIZED = False


def _connect() -> sqlite3.Connection:
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    connection = sqlite3.connect(DB_PATH, timeout=10)
    connection.row_factory = sqlite3.Row
    return connection


def init_db() -> None:
    """Create the schema once per process."""
    global _INITIALIZED
    with _LOCK:
        if _INITIALIZED:
            return
        connection = _connect()
        try:
            connection.execute(
                """
                CREATE TABLE IF NOT EXISTS tv_wods (
                    room TEXT PRIMARY KEY NOT NULL,
                    payload TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                )
                """
            )
            connection.commit()
        finally:
            connection.close()
        _INITIALIZED = True


def _updated_at() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z")


def save_active(room: str, payload: dict[str, Any]) -> dict[str, Any]:
    """Store the active WOD for a room and return the enriched record."""
    init_db()
    updated_at = _updated_at()
    record = {**payload, "roomCode": room, "updatedAt": updated_at}
    serialized = json.dumps(record, ensure_ascii=False)

    with _LOCK:
        connection = _connect()
        try:
            connection.execute(
                """
                INSERT INTO tv_wods (room, payload, updated_at)
                VALUES (?, ?, ?)
                ON CONFLICT(room) DO UPDATE SET
                    payload = excluded.payload,
                    updated_at = excluded.updated_at
                """,
                (room, serialized, updated_at),
            )
            connection.commit()
        finally:
            connection.close()

    return record


def get_active(room: str) -> Optional[dict[str, Any]]:
    """Return the active WOD for a room, or None."""
    init_db()
    with _LOCK:
        connection = _connect()
        try:
            row = connection.execute(
                "SELECT payload FROM tv_wods WHERE room = ?",
                (room,),
            ).fetchone()
        finally:
            connection.close()

    if not row:
        return None
    try:
        return json.loads(row["payload"])
    except (TypeError, ValueError):
        return None


def list_active() -> list[dict[str, Any]]:
    """Return every active room, newest first."""
    init_db()
    with _LOCK:
        connection = _connect()
        try:
            rows = connection.execute(
                "SELECT payload FROM tv_wods ORDER BY updated_at DESC"
            ).fetchall()
        finally:
            connection.close()

    result: list[dict[str, Any]] = []
    for row in rows:
        try:
            result.append(json.loads(row["payload"]))
        except (TypeError, ValueError):
            continue
    return result


def clear_room(room: str) -> bool:
    """Remove the active WOD of a room. Returns True when something was deleted."""
    init_db()
    with _LOCK:
        connection = _connect()
        try:
            cursor = connection.execute("DELETE FROM tv_wods WHERE room = ?", (room,))
            connection.commit()
            return cursor.rowcount > 0
        finally:
            connection.close()
