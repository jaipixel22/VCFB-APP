"""Tests for the RM (récords máximos) catalog and athlete marks API."""

from __future__ import annotations

import os
import tempfile

_TMP = tempfile.mkdtemp(prefix="vcfb-rm-test-")
os.environ.setdefault("VCFB_DATA_DIR", _TMP)
os.environ.setdefault("VCFB_DB_PATH", os.path.join(_TMP, "rm-test.db"))

from fastapi.testclient import TestClient  # noqa: E402

from app import rm  # noqa: E402
from app.main import app  # noqa: E402

client = TestClient(app)


def test_catalog_is_seeded_with_both_categories():
    response = client.get("/api/rm/metrics")
    assert response.status_code == 200
    metrics = response.json()["metrics"]
    categories = {metric["categoria"] for metric in metrics}
    assert categories == {"levantamiento", "resistencia"}
    assert any(metric["nombre"] == "Snatch" for metric in metrics)
    assert any(metric["nombre"] == "5K" for metric in metrics)


def test_create_update_archive_and_reorder_metrics():
    created = client.post(
        "/api/rm/metrics",
        json={
            "nombre": "Ring Muscle Up",
            "categoria": "resistencia",
            "tipo_valor": "numero",
            "unidad": "reps",
        },
    )
    assert created.status_code == 201
    metric = created.json()
    assert metric["activo"] is True
    assert metric["orden"] >= 0

    duplicate = client.post(
        "/api/rm/metrics",
        json={"nombre": "ring muscle up", "categoria": "resistencia", "tipo_valor": "numero"},
    )
    assert duplicate.status_code == 409

    updated = client.patch(
        f"/api/rm/metrics/{metric['id']}",
        json={"nombre": "Ring MU", "unidad": "reps"},
    )
    assert updated.status_code == 200
    assert updated.json()["nombre"] == "Ring MU"

    archived = client.delete(f"/api/rm/metrics/{metric['id']}")
    assert archived.status_code == 200
    assert archived.json()["deleted"] is False

    visible = client.get("/api/rm/metrics").json()["metrics"]
    assert all(item["id"] != metric["id"] for item in visible)
    with_archived = client.get(
        "/api/rm/metrics", params={"includeArchived": True}
    ).json()["metrics"]
    assert any(item["id"] == metric["id"] for item in with_archived)

    ordered = client.post(
        "/api/rm/metrics/reorder",
        json={"ids": [metric["id"]]},
    )
    assert ordered.status_code == 200
    reordered = next(item for item in ordered.json()["metrics"] if item["id"] == metric["id"])
    assert reordered["orden"] == 0


def test_metric_validation_rejects_unknown_fields():
    bad = client.post(
        "/api/rm/metrics",
        json={"nombre": "Test", "categoria": "resistencia", "extra": "nope"},
    )
    assert bad.status_code == 422

    bad_category = client.post(
        "/api/rm/metrics",
        json={"nombre": "Test", "categoria": "cardio"},
    )
    assert bad_category.status_code == 422


def _metric_id(nombre: str) -> str:
    metrics = client.get("/api/rm/metrics").json()["metrics"]
    return next(metric["id"] for metric in metrics if metric["nombre"] == nombre)


def test_upsert_marks_supports_numbers_times_and_annotations():
    athlete = "ath_rm_test"
    snatch_id = _metric_id("Snatch")
    five_k_id = _metric_id("5K")

    numeric = client.put(
        f"/api/rm/athletes/{athlete}/marks/{snatch_id}",
        json={"valor": "60,5", "nota": "PR del ciclo", "fecha": "2026-12-01"},
    )
    assert numeric.status_code == 200
    assert numeric.json()["valor"] == "60.5"
    assert numeric.json()["metric"]["nombre"] == "Snatch"

    time_mark = client.put(
        f"/api/rm/athletes/{athlete}/marks/{five_k_id}",
        json={"valor": "20'28\""},
    )
    assert time_mark.status_code == 200
    assert time_mark.json()["valor"] == "20'28\""

    updated = client.put(
        f"/api/rm/athletes/{athlete}/marks/{snatch_id}",
        json={"valor": "62"},
    )
    assert updated.status_code == 200
    marks = client.get(f"/api/rm/athletes/{athlete}/marks").json()["marks"]
    assert len(marks) == 2
    assert next(mark for mark in marks if mark["metricId"] == snatch_id)["valor"] == "62"

    bad_number = client.put(
        f"/api/rm/athletes/{athlete}/marks/{snatch_id}",
        json={"valor": "59/105"},
    )
    assert bad_number.status_code == 422

    bad_time = client.put(
        f"/api/rm/athletes/{athlete}/marks/{five_k_id}",
        json={"valor": "rápido"},
    )
    assert bad_time.status_code == 422


def test_text_metrics_keep_board_annotations():
    created = client.post(
        "/api/rm/metrics",
        json={
            "nombre": "Combo Snatch",
            "categoria": "levantamiento",
            "tipo_valor": "texto",
        },
    )
    assert created.status_code == 201
    metric_id = created.json()["id"]

    saved = client.put(
        "/api/rm/athletes/ath_rm_notes/marks/" + metric_id,
        json={"valor": "59/105", "nota": "50 (Snatch)"},
    )
    assert saved.status_code == 200
    assert saved.json()["valor"] == "59/105"
    assert saved.json()["nota"] == "50 (Snatch)"


def test_consolidated_and_delete_mark():
    athlete = "ath_rm_consolidated"
    metric_id = _metric_id("Back Squat")
    client.put(
        f"/api/rm/athletes/{athlete}/marks/{metric_id}",
        json={"valor": "120"},
    )

    consolidated = client.get("/api/rm/consolidated", params={"category": "levantamiento"})
    assert consolidated.status_code == 200
    body = consolidated.json()
    assert any(item["athleteId"] == athlete for item in body["athletes"])
    assert all(metric["categoria"] == "levantamiento" for metric in body["metrics"])

    deleted = client.delete(f"/api/rm/athletes/{athlete}/marks/{metric_id}")
    assert deleted.status_code == 200
    assert client.delete(f"/api/rm/athletes/{athlete}/marks/{metric_id}").status_code == 404


def test_purge_requires_metric_without_marks():
    created = client.post(
        "/api/rm/metrics",
        json={"nombre": "Prueba borrable", "categoria": "resistencia", "tipo_valor": "numero"},
    ).json()
    metric_id = created["id"]

    assert client.delete(f"/api/rm/metrics/{metric_id}", params={"purge": True}).status_code == 200

    created = client.post(
        "/api/rm/metrics",
        json={"nombre": "Prueba con marca", "categoria": "resistencia", "tipo_valor": "numero"},
    ).json()
    metric_id = created["id"]
    client.put(f"/api/rm/athletes/ath_purge/marks/{metric_id}", json={"valor": "10"})
    assert client.delete(f"/api/rm/metrics/{metric_id}", params={"purge": True}).status_code == 409


def test_writes_require_coach_token_when_configured(monkeypatch):
    monkeypatch.setenv("VCFB_RM_TOKEN", "coach-secret")
    payload = {"nombre": "Prueba protegida", "categoria": "resistencia", "tipo_valor": "numero"}

    assert client.post("/api/rm/metrics", json=payload).status_code == 401
    created = client.post(
        "/api/rm/metrics",
        json=payload,
        headers={"X-VCFB-Token": "coach-secret"},
    )
    assert created.status_code == 201
    metric_id = created.json()["id"]
    assert (
        client.put(
            f"/api/rm/athletes/ath_secure/marks/{metric_id}",
            json={"valor": "5"},
        ).status_code
        == 401
    )
    assert client.get("/api/rm/metrics").status_code == 200


def test_archived_metric_rejects_new_marks():
    metric = client.post(
        "/api/rm/metrics",
        json={"nombre": "Prueba archivada", "categoria": "resistencia", "tipo_valor": "numero"},
    ).json()
    client.delete(f"/api/rm/metrics/{metric['id']}")
    response = client.put(
        f"/api/rm/athletes/ath_archive/marks/{metric['id']}",
        json={"valor": "1"},
    )
    assert response.status_code == 409
    assert rm.get_metric(metric["id"]) is not None
