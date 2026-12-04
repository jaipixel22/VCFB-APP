"""Récords Máximos (RM) y marcas de resistencia.

Mantiene el catálogo configurable de pruebas y las marcas vigentes por atleta.
Usa SQLite con el mismo patrón que `store.py` (conexión por operación y lock)
para no añadir infraestructura que el proyecto no tiene.
"""

from __future__ import annotations

import os
import re
import sqlite3
import threading
import uuid
from datetime import date, datetime, timezone
from typing import Any, List, Literal, Optional

from fastapi import APIRouter, Depends, Header, HTTPException, Query, status
from pydantic import BaseModel, ConfigDict, Field, field_validator

from .config import DB_PATH

Category = Literal["levantamiento", "resistencia"]
ValueType = Literal["numero", "tiempo", "texto"]

_LOCK = threading.Lock()
_INITIALIZED = False

_NUMERIC_RE = re.compile(r"^\d{1,7}([.,]\d{1,3})?$")
_TIME_RE = re.compile(r"^\d{1,3}([:'\u2019]\d{1,2}){1,2}[\"\u201d]?$")


def _connect() -> sqlite3.Connection:
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    connection = sqlite3.connect(DB_PATH, timeout=10)
    connection.row_factory = sqlite3.Row
    connection.execute("PRAGMA foreign_keys = ON")
    return connection


def _now() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z")


def _new_id(prefix: str) -> str:
    return f"{prefix}_{uuid.uuid4().hex[:16]}"


DEFAULT_METRICS: list[dict[str, Any]] = [
    # Levantamientos / RM (carga en kg o libras según el box).
    {"nombre": "Snatch", "categoria": "levantamiento", "tipo_valor": "numero", "unidad": "kg"},
    {"nombre": "Clean & Jerk", "categoria": "levantamiento", "tipo_valor": "numero", "unidad": "kg"},
    {"nombre": "Back Squat", "categoria": "levantamiento", "tipo_valor": "numero", "unidad": "kg"},
    {"nombre": "Bench Press", "categoria": "levantamiento", "tipo_valor": "numero", "unidad": "kg"},
    {"nombre": "Military Press", "categoria": "levantamiento", "tipo_valor": "numero", "unidad": "kg"},
    {"nombre": "Front Squat", "categoria": "levantamiento", "tipo_valor": "numero", "unidad": "kg"},
    {"nombre": "Deadlift", "categoria": "levantamiento", "tipo_valor": "numero", "unidad": "kg"},
    # Resistencia (repeticiones o tiempo).
    {"nombre": "Air Squat", "categoria": "resistencia", "tipo_valor": "numero", "unidad": "reps"},
    {"nombre": "Pushups", "categoria": "resistencia", "tipo_valor": "numero", "unidad": "reps"},
    {"nombre": "Situps", "categoria": "resistencia", "tipo_valor": "numero", "unidad": "reps"},
    {"nombre": "Assisted Pullups", "categoria": "resistencia", "tipo_valor": "numero", "unidad": "reps"},
    {"nombre": "3K", "categoria": "resistencia", "tipo_valor": "tiempo", "unidad": "min"},
    {"nombre": "5K", "categoria": "resistencia", "tipo_valor": "tiempo", "unidad": "min"},
    {"nombre": "Burpees", "categoria": "resistencia", "tipo_valor": "numero", "unidad": "reps"},
]


def init_db() -> None:
    """Crea el esquema y siembra el catálogo base una sola vez."""
    global _INITIALIZED
    with _LOCK:
        if _INITIALIZED:
            return
        connection = _connect()
        try:
            connection.executescript(
                """
                CREATE TABLE IF NOT EXISTS rm_metrics (
                    id TEXT PRIMARY KEY NOT NULL,
                    nombre TEXT NOT NULL,
                    categoria TEXT NOT NULL CHECK (categoria IN ('levantamiento', 'resistencia')),
                    tipo_valor TEXT NOT NULL CHECK (tipo_valor IN ('numero', 'tiempo', 'texto')),
                    unidad TEXT NOT NULL DEFAULT '',
                    orden INTEGER NOT NULL DEFAULT 0,
                    activo INTEGER NOT NULL DEFAULT 1,
                    created_at TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                );

                CREATE UNIQUE INDEX IF NOT EXISTS rm_metrics_unique_name
                    ON rm_metrics (categoria, nombre COLLATE NOCASE);

                CREATE TABLE IF NOT EXISTS rm_records (
                    id TEXT PRIMARY KEY NOT NULL,
                    athlete_id TEXT NOT NULL,
                    metric_id TEXT NOT NULL,
                    valor TEXT NOT NULL,
                    nota TEXT NOT NULL DEFAULT '',
                    fecha TEXT NOT NULL,
                    created_at TEXT NOT NULL,
                    updated_at TEXT NOT NULL,
                    UNIQUE (athlete_id, metric_id),
                    FOREIGN KEY (metric_id) REFERENCES rm_metrics (id) ON DELETE CASCADE
                );

                CREATE INDEX IF NOT EXISTS rm_records_athlete
                    ON rm_records (athlete_id);
                CREATE INDEX IF NOT EXISTS rm_records_metric
                    ON rm_records (metric_id);
                """
            )
            existing = connection.execute("SELECT COUNT(*) AS total FROM rm_metrics").fetchone()
            if not existing or int(existing["total"]) == 0:
                now = _now()
                for position, metric in enumerate(DEFAULT_METRICS):
                    connection.execute(
                        """
                        INSERT INTO rm_metrics
                            (id, nombre, categoria, tipo_valor, unidad, orden, activo, created_at, updated_at)
                        VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?)
                        """,
                        (
                            _new_id("rm_metric"),
                            metric["nombre"],
                            metric["categoria"],
                            metric["tipo_valor"],
                            metric["unidad"],
                            position,
                            now,
                            now,
                        ),
                    )
            connection.commit()
        finally:
            connection.close()
        _INITIALIZED = True


def _metric_row(row: sqlite3.Row) -> dict[str, Any]:
    return {
        "id": row["id"],
        "nombre": row["nombre"],
        "categoria": row["categoria"],
        "tipoValor": row["tipo_valor"],
        "unidad": row["unidad"],
        "orden": int(row["orden"]),
        "activo": bool(row["activo"]),
        "createdAt": row["created_at"],
        "updatedAt": row["updated_at"],
    }


def _record_row(row: sqlite3.Row) -> dict[str, Any]:
    return {
        "id": row["id"],
        "athleteId": row["athlete_id"],
        "metricId": row["metric_id"],
        "valor": row["valor"],
        "nota": row["nota"],
        "fecha": row["fecha"],
        "createdAt": row["created_at"],
        "updatedAt": row["updated_at"],
    }


# ---------------------------------------------------------------------------
# Esquemas Pydantic
# ---------------------------------------------------------------------------


class MetricCreate(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    nombre: str = Field(..., min_length=1, max_length=60)
    categoria: Category
    tipo_valor: ValueType = "numero"
    unidad: str = Field(default="", max_length=16)
    orden: Optional[int] = Field(default=None, ge=0, le=9999)
    activo: bool = True

    @field_validator("nombre")
    @classmethod
    def clean_nombre(cls, value: str) -> str:
        value = " ".join(value.split())
        if not value:
            raise ValueError("El nombre de la prueba es obligatorio.")
        return value


class MetricUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    nombre: Optional[str] = Field(default=None, min_length=1, max_length=60)
    categoria: Optional[Category] = None
    tipo_valor: Optional[ValueType] = None
    unidad: Optional[str] = Field(default=None, max_length=16)
    orden: Optional[int] = Field(default=None, ge=0, le=9999)
    activo: Optional[bool] = None

    @field_validator("nombre")
    @classmethod
    def clean_nombre(cls, value: Optional[str]) -> Optional[str]:
        if value is None:
            return value
        value = " ".join(value.split())
        if not value:
            raise ValueError("El nombre de la prueba es obligatorio.")
        return value


class ReorderPayload(BaseModel):
    model_config = ConfigDict(extra="forbid")

    ids: List[str] = Field(..., min_length=1, max_length=500)


class RecordUpsert(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    valor: str = Field(..., min_length=1, max_length=80)
    nota: str = Field(default="", max_length=160)
    fecha: Optional[date] = None

    @field_validator("valor")
    @classmethod
    def clean_valor(cls, value: str) -> str:
        value = value.replace("\x00", "").strip()
        if not value:
            raise ValueError("La marca no puede estar vacía.")
        return value

    @field_validator("nota")
    @classmethod
    def clean_nota(cls, value: str) -> str:
        return value.replace("\x00", "").strip()


# ---------------------------------------------------------------------------
# Validación de marcas (números, tiempos y anotaciones)
# ---------------------------------------------------------------------------


def normalize_mark(tipo_valor: str, valor: str) -> str:
    text = valor.replace("\x00", "").strip()
    if not text:
        raise HTTPException(status_code=422, detail="La marca no puede estar vacía.")
    if tipo_valor == "numero":
        if not _NUMERIC_RE.match(text):
            raise HTTPException(
                status_code=422,
                detail="Esta prueba solo admite un número, por ejemplo 62.5 o 60,5.",
            )
        return text.replace(",", ".")
    if tipo_valor == "tiempo":
        if not _TIME_RE.match(text):
            raise HTTPException(
                status_code=422,
                detail="Usa un tiempo como 18'17\", 20:28 o 1:02:30.",
            )
        return text
    if tipo_valor == "texto":
        if len(text) > 80:
            raise HTTPException(status_code=422, detail="La marca no puede superar 80 caracteres.")
        return text
    raise HTTPException(status_code=422, detail="Tipo de valor desconocido.")


# ---------------------------------------------------------------------------
# Autenticación opcional de coach
# ---------------------------------------------------------------------------


def require_coach(
    x_vcfb_token: Optional[str] = Header(default=None, alias="X-VCFB-Token"),
) -> None:
    """Exige la clave compartida del box cuando `VCFB_RM_TOKEN` está definida.

    El proyecto no tiene login de usuarios: la app móvil es local y el backend
    solo se despliega en la red del box. Esta clave opcional evita que
    cualquier dispositivo de la LAN edite marcas sin permiso.
    """

    expected = os.getenv("VCFB_RM_TOKEN", "").strip()
    if expected and x_vcfb_token != expected:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Clave de coach no válida.",
        )


# ---------------------------------------------------------------------------
# Catálogo
# ---------------------------------------------------------------------------


def list_metrics(include_archived: bool = False) -> list[dict[str, Any]]:
    init_db()
    query = "SELECT * FROM rm_metrics"
    if not include_archived:
        query += " WHERE activo = 1"
    query += " ORDER BY categoria, orden, nombre COLLATE NOCASE"
    with _LOCK:
        connection = _connect()
        try:
            rows = connection.execute(query).fetchall()
        finally:
            connection.close()
    return [_metric_row(row) for row in rows]


def get_metric(metric_id: str, include_archived: bool = True) -> Optional[dict[str, Any]]:
    init_db()
    query = "SELECT * FROM rm_metrics WHERE id = ?"
    if not include_archived:
        query += " AND activo = 1"
    with _LOCK:
        connection = _connect()
        try:
            row = connection.execute(query, (metric_id,)).fetchone()
        finally:
            connection.close()
    return _metric_row(row) if row else None


def create_metric(payload: MetricCreate) -> dict[str, Any]:
    init_db()
    now = _now()
    with _LOCK:
        connection = _connect()
        try:
            position = payload.orden
            if position is None:
                row = connection.execute(
                    "SELECT COALESCE(MAX(orden), -1) + 1 AS next FROM rm_metrics WHERE categoria = ?",
                    (payload.categoria,),
                ).fetchone()
                position = int(row["next"])
            connection.execute(
                """
                INSERT INTO rm_metrics
                    (id, nombre, categoria, tipo_valor, unidad, orden, activo, created_at, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    _new_id("rm_metric"),
                    payload.nombre,
                    payload.categoria,
                    payload.tipo_valor,
                    payload.unidad,
                    position,
                    1 if payload.activo else 0,
                    now,
                    now,
                ),
            )
            connection.commit()
            row = connection.execute(
                "SELECT * FROM rm_metrics WHERE categoria = ? AND nombre = ? COLLATE NOCASE",
                (payload.categoria, payload.nombre),
            ).fetchone()
        except sqlite3.IntegrityError as exc:
            raise HTTPException(
                status_code=409,
                detail="Ya existe una prueba con ese nombre en la categoría.",
            ) from exc
        finally:
            connection.close()
    return _metric_row(row)


def update_metric(metric_id: str, payload: MetricUpdate) -> dict[str, Any]:
    init_db()
    changes: dict[str, Any] = {}
    if payload.nombre is not None:
        changes["nombre"] = payload.nombre
    if payload.categoria is not None:
        changes["categoria"] = payload.categoria
    if payload.tipo_valor is not None:
        changes["tipo_valor"] = payload.tipo_valor
    if payload.unidad is not None:
        changes["unidad"] = payload.unidad
    if payload.orden is not None:
        changes["orden"] = payload.orden
    if payload.activo is not None:
        changes["activo"] = 1 if payload.activo else 0

    with _LOCK:
        connection = _connect()
        try:
            row = connection.execute("SELECT * FROM rm_metrics WHERE id = ?", (metric_id,)).fetchone()
            if not row:
                raise HTTPException(status_code=404, detail="Prueba no encontrada.")
            if changes:
                changes["updated_at"] = _now()
                assignments = ", ".join(f"{column} = ?" for column in changes)
                connection.execute(
                    f"UPDATE rm_metrics SET {assignments} WHERE id = ?",
                    (*changes.values(), metric_id),
                )
                connection.commit()
            row = connection.execute("SELECT * FROM rm_metrics WHERE id = ?", (metric_id,)).fetchone()
        except sqlite3.IntegrityError as exc:
            raise HTTPException(
                status_code=409,
                detail="Ya existe una prueba con ese nombre en la categoría.",
            ) from exc
        finally:
            connection.close()
    return _metric_row(row)


def delete_metric(metric_id: str, purge: bool = False) -> dict[str, Any]:
    init_db()
    with _LOCK:
        connection = _connect()
        try:
            row = connection.execute("SELECT * FROM rm_metrics WHERE id = ?", (metric_id,)).fetchone()
            if not row:
                raise HTTPException(status_code=404, detail="Prueba no encontrada.")
            total = connection.execute(
                "SELECT COUNT(*) AS total FROM rm_records WHERE metric_id = ?",
                (metric_id,),
            ).fetchone()
            if purge:
                if total and int(total["total"]) > 0:
                    raise HTTPException(
                        status_code=409,
                        detail="La prueba tiene marcas registradas. Archívala en su lugar.",
                    )
                connection.execute("DELETE FROM rm_metrics WHERE id = ?", (metric_id,))
                connection.commit()
                return {"ok": True, "id": metric_id, "deleted": True}
            connection.execute(
                "UPDATE rm_metrics SET activo = 0, updated_at = ? WHERE id = ?",
                (_now(), metric_id),
            )
            connection.commit()
        finally:
            connection.close()
    return {"ok": True, "id": metric_id, "deleted": False}


def reorder_metrics(ids: List[str]) -> list[dict[str, Any]]:
    init_db()
    unique_ids = list(dict.fromkeys(ids))
    with _LOCK:
        connection = _connect()
        try:
            now = _now()
            for position, metric_id in enumerate(unique_ids):
                connection.execute(
                    "UPDATE rm_metrics SET orden = ?, updated_at = ? WHERE id = ?",
                    (position, now, metric_id),
                )
            connection.commit()
        finally:
            connection.close()
    return list_metrics(include_archived=True)


# ---------------------------------------------------------------------------
# Marcas por atleta
# ---------------------------------------------------------------------------


def list_records(athlete_id: Optional[str] = None) -> list[dict[str, Any]]:
    init_db()
    query = "SELECT * FROM rm_records"
    params: tuple[Any, ...] = ()
    if athlete_id:
        query += " WHERE athlete_id = ?"
        params = (athlete_id,)
    query += " ORDER BY updated_at DESC"
    with _LOCK:
        connection = _connect()
        try:
            rows = connection.execute(query, params).fetchall()
        finally:
            connection.close()
    return [_record_row(row) for row in rows]


def list_athlete_marks(athlete_id: str) -> dict[str, Any]:
    init_db()
    records = list_records(athlete_id)
    metrics = {metric["id"]: metric for metric in list_metrics(include_archived=True)}
    marks = [
        {**record, "metric": metrics.get(record["metricId"])}
        for record in records
        if record["metricId"] in metrics
    ]
    return {"athleteId": athlete_id, "marks": marks}


def upsert_record(athlete_id: str, metric_id: str, payload: RecordUpsert) -> dict[str, Any]:
    init_db()
    metric = get_metric(metric_id)
    if not metric:
        raise HTTPException(status_code=404, detail="Prueba no encontrada.")
    if not metric["activo"]:
        raise HTTPException(status_code=409, detail="La prueba está archivada.")
    valor = normalize_mark(metric["tipoValor"], payload.valor)
    fecha = (payload.fecha or datetime.now(timezone.utc).date()).isoformat()
    now = _now()

    with _LOCK:
        connection = _connect()
        try:
            existing = connection.execute(
                "SELECT * FROM rm_records WHERE athlete_id = ? AND metric_id = ?",
                (athlete_id, metric_id),
            ).fetchone()
            if existing:
                connection.execute(
                    """
                    UPDATE rm_records
                    SET valor = ?, nota = ?, fecha = ?, updated_at = ?
                    WHERE id = ?
                    """,
                    (valor, payload.nota, fecha, now, existing["id"]),
                )
                record_id = existing["id"]
            else:
                record_id = _new_id("rm_record")
                connection.execute(
                    """
                    INSERT INTO rm_records
                        (id, athlete_id, metric_id, valor, nota, fecha, created_at, updated_at)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (record_id, athlete_id, metric_id, valor, payload.nota, fecha, now, now),
                )
            connection.commit()
            row = connection.execute("SELECT * FROM rm_records WHERE id = ?", (record_id,)).fetchone()
        finally:
            connection.close()
    return {**_record_row(row), "metric": metric}


def delete_record(athlete_id: str, metric_id: str) -> dict[str, Any]:
    init_db()
    with _LOCK:
        connection = _connect()
        try:
            cursor = connection.execute(
                "DELETE FROM rm_records WHERE athlete_id = ? AND metric_id = ?",
                (athlete_id, metric_id),
            )
            connection.commit()
        finally:
            connection.close()
    if cursor.rowcount == 0:
        raise HTTPException(status_code=404, detail="Marca no encontrada.")
    return {"ok": True, "athleteId": athlete_id, "metricId": metric_id}


def consolidated(category: Optional[str] = None) -> dict[str, Any]:
    """Catálogo con la marca vigente de cada atleta, listo para la pizarra."""
    init_db()
    metrics = [
        metric
        for metric in list_metrics(include_archived=False)
        if not category or metric["categoria"] == category
    ]
    allowed = {metric["id"] for metric in metrics}
    records = list_records()
    by_athlete: dict[str, dict[str, Any]] = {}
    for record in records:
        if record["metricId"] not in allowed:
            continue
        bucket = by_athlete.setdefault(record["athleteId"], {})
        current = bucket.get(record["metricId"])
        if not current or record["updatedAt"] > current["updatedAt"]:
            bucket[record["metricId"]] = record
    return {
        "metrics": metrics,
        "athletes": [
            {
                "athleteId": athlete_id,
                "marks": [
                    {**record, "metricId": metric_id}
                    for metric_id, record in sorted(marks.items())
                ],
            }
            for athlete_id, marks in sorted(by_athlete.items())
        ],
    }


# ---------------------------------------------------------------------------
# Router
# ---------------------------------------------------------------------------


router = APIRouter(prefix="/api/rm", tags=["rm"])


@router.get("/metrics")
async def api_list_metrics(
    include_archived: bool = Query(default=False, alias="includeArchived"),
    category: Optional[Category] = Query(default=None),
):
    metrics = list_metrics(include_archived=include_archived)
    if category:
        metrics = [metric for metric in metrics if metric["categoria"] == category]
    return {"metrics": metrics}


@router.post("/metrics", dependencies=[Depends(require_coach)], status_code=201)
async def api_create_metric(payload: MetricCreate):
    return create_metric(payload)


@router.patch("/metrics/{metric_id}", dependencies=[Depends(require_coach)])
async def api_update_metric(metric_id: str, payload: MetricUpdate):
    return update_metric(metric_id, payload)


@router.delete("/metrics/{metric_id}", dependencies=[Depends(require_coach)])
async def api_delete_metric(metric_id: str, purge: bool = Query(default=False)):
    return delete_metric(metric_id, purge=purge)


@router.post("/metrics/reorder", dependencies=[Depends(require_coach)])
async def api_reorder_metrics(payload: ReorderPayload):
    return {"metrics": reorder_metrics(payload.ids)}


@router.get("/records")
async def api_list_records(athlete: Optional[str] = Query(default=None, alias="athleteId")):
    return {"records": list_records(athlete)}


@router.get("/athletes/{athlete_id}/marks")
async def api_athlete_marks(athlete_id: str):
    return list_athlete_marks(athlete_id)


@router.put(
    "/athletes/{athlete_id}/marks/{metric_id}",
    dependencies=[Depends(require_coach)],
)
async def api_upsert_mark(athlete_id: str, metric_id: str, payload: RecordUpsert):
    return upsert_record(athlete_id, metric_id, payload)


@router.delete(
    "/athletes/{athlete_id}/marks/{metric_id}",
    dependencies=[Depends(require_coach)],
)
async def api_delete_mark(athlete_id: str, metric_id: str):
    return delete_record(athlete_id, metric_id)


@router.get("/consolidated")
async def api_consolidated(category: Optional[Category] = Query(default=None)):
    return consolidated(category)
