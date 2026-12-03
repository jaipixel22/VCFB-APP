"""Pydantic models shared by the REST and WebSocket endpoints."""

from __future__ import annotations

from datetime import date, datetime, timezone
from typing import List, Optional

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z")


class WodBlock(BaseModel):
    """One visual block of the training board (Warm-up, Strength, Metcon...)."""

    model_config = ConfigDict(extra="ignore", str_strip_whitespace=True)

    title: str = Field(default="Entrenamiento", max_length=80)
    content: str = Field(..., min_length=1, max_length=5000)

    @field_validator("title")
    @classmethod
    def clean_title(cls, value: str) -> str:
        value = " ".join(value.split())
        return (value or "Entrenamiento")[:80]

    @field_validator("content")
    @classmethod
    def clean_content(cls, value: str) -> str:
        value = value.replace("\x00", "").strip()
        if not value:
            raise ValueError("El bloque no puede estar vacío.")
        return value


class WodPayload(BaseModel):
    """Active WOD broadcast to every TV subscribed to a room."""

    model_config = ConfigDict(extra="ignore", populate_by_name=True, str_strip_whitespace=True)

    roomCode: str = Field(default="0000", pattern=r"^\d{4}$")
    title: str = Field(..., min_length=1, max_length=200)
    date: str = Field(..., description="Fecha ISO con formato AAAA-MM-DD")
    type: Optional[str] = Field(default=None, max_length=80)
    blocks: List[WodBlock] = Field(default_factory=list, min_length=1, max_length=24)
    notes: Optional[str] = Field(default=None, max_length=4000)
    sentAt: str = Field(default_factory=_now_iso, max_length=64)
    source: Optional[str] = Field(default=None, max_length=80)

    @field_validator("date")
    @classmethod
    def validate_date(cls, value: str) -> str:
        try:
            date.fromisoformat(value)
        except ValueError as exc:
            raise ValueError("La fecha debe tener formato AAAA-MM-DD.") from exc
        return value

    @field_validator("roomCode")
    @classmethod
    def validate_room_code(cls, value: str) -> str:
        if len(value) != 4 or not value.isdigit():
            raise ValueError("El código de sala debe tener exactamente 4 dígitos.")
        return value

    @field_validator("title")
    @classmethod
    def clean_title(cls, value: str) -> str:
        value = " ".join(value.split())
        if not value:
            raise ValueError("El título del WOD es obligatorio.")
        return value

    @model_validator(mode="after")
    def validate_blocks(self) -> "WodPayload":
        if not self.blocks:
            raise ValueError("El WOD debe incluir al menos un bloque.")
        return self
