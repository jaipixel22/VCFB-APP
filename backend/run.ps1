$ErrorActionPreference = "Stop"

if (-not (Test-Path ".venv")) {
    python -m venv .venv
}

. .\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
python -m pip install -r requirements.txt

# 0.0.0.0 permite que el telefono y la TV entren por la IP de la PC en la LAN.
python -m uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
