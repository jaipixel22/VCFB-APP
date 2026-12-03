"""API tests for the VCFB TV sync backend.

The temporary SQLite path is configured before importing the app so the tests
never touch the real gym database.
"""

from __future__ import annotations

import os
import tempfile

_TMP = tempfile.mkdtemp(prefix="vcfb-tv-test-")
os.environ["VCFB_DATA_DIR"] = _TMP
os.environ["VCFB_DB_PATH"] = os.path.join(_TMP, "test.db")

from fastapi.testclient import TestClient  # noqa: E402

from app.main import app  # noqa: E402
from app import store  # noqa: E402

client = TestClient(app)

PAYLOAD = {
    "roomCode": "1234",
    "title": "Fuerza + Metcon",
    "date": "2026-12-02",
    "type": "Fuerza",
    "blocks": [
        {"title": "Warm-up", "content": "Movilidad + 400 m remo"},
        {"title": "Strength", "content": "Back squat 5x5 al 75%"},
        {"title": "Metcon", "content": "12 min AMRAP: 8 burpees, 10 KB swings"},
    ],
    "notes": "Escalar según nivel",
    "sentAt": "2026-12-02T18:30:00Z",
    "source": "VCFB-APP",
}


def test_health():
    response = client.get("/api/health")
    assert response.status_code == 200
    assert response.json()["ok"] is True


def test_post_and_get_active_wod():
    response = client.post("/api/tv/wod", json={**PAYLOAD, "roomCode": "1111"})
    assert response.status_code == 200
    body = response.json()
    assert body["ok"] is True
    assert body["room"] == "1111"
    assert body["data"]["title"] == PAYLOAD["title"]
    assert body["updatedAt"]

    active = client.get("/api/tv/wod", params={"room": "1111"})
    assert active.status_code == 200
    assert active.json()["roomCode"] == "1111"
    assert active.json()["blocks"][0]["title"] == "Warm-up"


def test_rooms_are_isolated():
    client.post("/api/tv/wod", json={**PAYLOAD, "roomCode": "2222"})
    assert client.get("/api/tv/wod", params={"room": "2222"}).status_code == 200
    assert client.get("/api/tv/wod", params={"room": "3333"}).status_code == 404


def test_validation_rejects_bad_payloads():
    bad_room = client.post("/api/tv/wod", json={**PAYLOAD, "roomCode": "12"})
    assert bad_room.status_code == 422

    bad_date = client.post(
        "/api/tv/wod",
        json={**PAYLOAD, "roomCode": "4444", "date": "2026-02-31"},
    )
    assert bad_date.status_code == 422

    no_blocks = client.post(
        "/api/tv/wod",
        json={**PAYLOAD, "roomCode": "5555", "blocks": []},
    )
    assert no_blocks.status_code == 422

    empty_block = client.post(
        "/api/tv/wod",
        json={**PAYLOAD, "roomCode": "6666", "blocks": [{"title": "Metcon", "content": "   "}]},
    )
    assert empty_block.status_code == 422


def test_websocket_receives_new_wod_immediately():
    with client.websocket_connect("/ws/tv?room=7788") as websocket:
        hello = websocket.receive_json()
        assert hello["type"] == "no-wod"

        websocket.send_text("ping")
        assert websocket.receive_json()["type"] == "pong"

        response = client.post("/api/tv/wod", json={**PAYLOAD, "roomCode": "7788"})
        assert response.status_code == 200
        assert response.json()["clients"] >= 1

        message = websocket.receive_json()
        assert message["type"] == "wod"
        assert message["room"] == "7788"
        assert message["data"]["title"] == PAYLOAD["title"]


def test_clear_active_wod():
    client.post("/api/tv/wod", json={**PAYLOAD, "roomCode": "8888"})
    removed = client.delete("/api/tv/wod", params={"room": "8888"})
    assert removed.status_code == 200
    assert client.get("/api/tv/wod", params={"room": "8888"}).status_code == 404


def test_get_active_wod_without_rooms_returns_404(monkeypatch):
    monkeypatch.setattr(store, "list_active", lambda: [])
    response = client.get("/api/tv/wod")
    assert response.status_code == 404
    assert "No hay WOD activo" in response.json()["detail"]


def test_delete_missing_room_returns_404():
    response = client.delete("/api/tv/wod", params={"room": "9999"})
    assert response.status_code == 404
    assert "No hay WOD activo" in response.json()["detail"]


def test_room_query_rejects_invalid_codes():
    assert client.get("/api/tv/wod", params={"room": "12"}).status_code == 422
    assert client.get("/api/tv/wod", params={"room": "abcd"}).status_code == 422
    assert client.delete("/api/tv/wod", params={"room": "123"}).status_code == 422
