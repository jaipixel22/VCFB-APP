$ErrorActionPreference = "Stop"

if (-not (Test-Path ".venv")) {
    python -m venv .venv
}

. .\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
python -m pip install -r requirements.txt

# 0.0.0.0 permite que el telefono y la TV entren por la IP de la PC en la LAN.
# Si existe backend/.env, uvicorn tambien lo carga ademas de load_dotenv().
if (Test-Path ".env") {
    python -m uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload --env-file .env
} else {
    python -m uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
}
