"""Runtime configuration for the VCFB TV sync backend."""

from __future__ import annotations

import os
from pathlib import Path

from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")

DATA_DIR = Path(os.getenv("VCFB_DATA_DIR", BASE_DIR / "data")).expanduser()
DB_PATH = Path(os.getenv("VCFB_DB_PATH", DATA_DIR / "tv.db")).expanduser()

ROOM_CODE_PATTERN = r"^\d{4}$"
DEFAULT_ROOM_CODE = "0000"

CORS_ORIGINS = [
    origin.strip()
    for origin in os.getenv("VCFB_CORS_ORIGINS", "*").split(",")
    if origin.strip()
]
