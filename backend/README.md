# VCFB Backend — Sincronización TV

Backend mínimo en **FastAPI** que guarda el WOD activo de cada sala y lo emite por
WebSocket a las pantallas Android TV del gimnasio. Persiste en **SQLite**, por lo
que el WOD sobrevive reinicios del servidor.

## Requisitos

- Python 3.11+ (probado con 3.14)
- Red local compartida entre la PC/servidor, el teléfono y la Android TV

## Arranque rápido (Windows PowerShell)

```powershell
cd backend
.\run.ps1
```

O manualmente:

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
python -m uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

En Linux/macOS:

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --host 0.0.0.0 --port 8000
```

Abre `http://localhost:8000/docs` para probar los endpoints desde Swagger.

> Para que el teléfono y la TV entren, usa la IP de la PC en la LAN
> (por ejemplo `http://192.168.1.50:8000`) y permite el puerto 8000 en el
> firewall de Windows.

## Endpoints

| Método | Ruta | Descripción |
|---|---|---|
| `POST` | `/api/tv/wod` | Guarda el WOD activo y lo emite a la sala indicada |
| `GET` | `/api/tv/wod?room=1234` | Devuelve el WOD activo de la sala |
| `GET` | `/api/tv/wod` | Devuelve todas las salas activas |
| `DELETE` | `/api/tv/wod?room=1234` | Limpia la sala (fin de clase) |
| `WS` | `/ws/tv?room=1234` | Canal en tiempo real de la sala |
| `GET` | `/api/health` | Health check |
| `GET` | `/api/rm/metrics` | Catálogo de pruebas RM/resistencia (`includeArchived`, `category`) |
| `POST` | `/api/rm/metrics` | Crea una prueba (coach) |
| `PATCH` | `/api/rm/metrics/{id}` | Edita nombre, categoría, tipo, unidad, orden o estado |
| `DELETE` | `/api/rm/metrics/{id}` | Archiva la prueba (`purge=true` solo si no tiene marcas) |
| `POST` | `/api/rm/metrics/reorder` | Reordena el catálogo con `{ "ids": [...] }` |
| `GET` | `/api/rm/athletes/{athleteId}/marks` | Marcas vigentes de un atleta |
| `PUT` | `/api/rm/athletes/{athleteId}/marks/{metricId}` | Crea o actualiza una marca (coach) |
| `DELETE` | `/api/rm/athletes/{athleteId}/marks/{metricId}` | Borra una marca (coach) |
| `GET` | `/api/rm/consolidated?category=` | Catálogo + marcas de todos los atletas |
| `GET` | `/api/rm/records?athleteId=` | Lista plana de marcas |

## Formato del POST

```json
{
  "roomCode": "4821",
  "title": "Fuerza + Metcon",
  "date": "2026-12-02",
  "type": "Fuerza",
  "blocks": [
    { "title": "Warm-up", "content": "Movilidad + 400 m remo" },
    { "title": "Strength", "content": "Back squat 5x5 al 75%" },
    { "title": "Metcon", "content": "12 min AMRAP: 8 burpees, 10 KB swings" }
  ],
  "notes": "Escalar según nivel",
  "sentAt": "2026-12-02T18:30:00Z",
  "source": "VCFB-APP"
}
```

## Prueba manual

```bash
curl -X POST http://localhost:8000/api/tv/wod \
  -H "Content-Type: application/json" \
  -d '{"roomCode":"4821","title":"Test","date":"2026-12-02","blocks":[{"title":"Metcon","content":"21-15-9 thrusters"}]}'

curl http://localhost:8000/api/tv/wod?room=4821
```

## WebSocket

La TV se conecta a `ws://IP:8000/ws/tv?room=4821` y recibe:

- Al conectar: `{"type":"wod", ...}` o `{"type":"no-wod", ...}`
- Al publicar el móvil: `{"type":"wod","room":"4821","data":{...}}`
- Heartbeat: envía `ping` y recibe `{"type":"pong"}`

## Tests

```powershell
cd backend
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements-dev.txt
python -m pytest -q
```

## Variables de entorno

Copia `.env.example` a `backend/.env` si necesitas cambiar la ubicación de la base o CORS. El backend carga ese archivo automáticamente al arrancar (`load_dotenv()`), tanto con `run.ps1` como con `uvicorn`.

| Variable | Default | Uso |
|---|---|---|
| `VCFB_DATA_DIR` | `./data` | Carpeta de la base |
| `VCFB_DB_PATH` | `./data/tv.db` | Archivo SQLite |
| `VCFB_CORS_ORIGINS` | `*` | Orígenes permitidos |
| `VCFB_RM_TOKEN` | vacío | Si se define, exige `X-VCFB-Token` en las escrituras de RM |

## Récords Máximos (RM)

El módulo `/api/rm` mantiene un catálogo configurable de pruebas separado en
`levantamiento` y `resistencia`, y una marca vigente por atleta y prueba.
Los valores se guardan como texto validado según el tipo de la prueba:

- `numero`: cargas o repeticiones (`62.5`, `60,5` se normaliza a `62.5`).
- `tiempo`: `18'17"`, `20:28`, `1:02:30`.
- `texto`: anotaciones de pizarra como `59/105` o `50 (Snatch)`.

`athleteId` es el identificador del atleta en la app móvil: el backend no
duplica el registro de atletas, solo guarda sus marcas. El catálogo base se
siembra la primera vez con Snatch, Clean & Jerk, Back Squat, Bench Press,
Military Press, Front Squat, Deadlift, Air Squat, Pushups, Situps,
Assisted Pullups, 3K, 5K y Burpees.

## Seguridad en LAN

Este servicio está pensado para la red privada del box. No expongas el puerto
8000 a Internet sin poner un proxy con HTTPS y autenticación. Si más adelante
quieres un token compartido, se puede añadir sin cambiar el contrato del WOD.
