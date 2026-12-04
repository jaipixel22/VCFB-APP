"""FastAPI entrypoint: REST + WebSocket bridge between the phone and the TV."""

from __future__ import annotations

from contextlib import asynccontextmanager
from typing import Optional

from fastapi import FastAPI, HTTPException, Query, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from starlette.concurrency import run_in_threadpool

from . import rm, store
from .config import CORS_ORIGINS
from .models import WodPayload
from .realtime import manager


@asynccontextmanager
async def lifespan(_: FastAPI):
    await run_in_threadpool(store.init_db)
    await run_in_threadpool(rm.init_db)
    yield


app = FastAPI(
    title="VCFB TV Sync API",
    description="Sincroniza el WOD activo del gimnasio con las pantallas Android TV y guarda los RM del box.",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/")
async def root():
    return {
        "service": "vcfb-tv-sync",
        "docs": "/docs",
        "websocket": "/ws/tv?room=0000",
    }


@app.get("/api/health")
async def health():
    return {"ok": True, "service": "vcfb-tv-sync"}


@app.post("/api/tv/wod")
async def set_tv_wod(payload: WodPayload):
    """Store the active WOD and push it to every TV of the room immediately."""
    data = payload.model_dump()
    record = await run_in_threadpool(store.save_active, payload.roomCode, data)

    clients = await manager.broadcast(
        payload.roomCode,
        {
            "type": "wod",
            "room": payload.roomCode,
            "updatedAt": record["updatedAt"],
            "data": record,
        },
    )

    return {
        "ok": True,
        "room": payload.roomCode,
        "updatedAt": record["updatedAt"],
        "clients": clients,
        "data": record,
    }


@app.get("/api/tv/wod")
async def get_tv_wod(room: Optional[str] = Query(default=None, pattern=r"^\d{4}$")):
    """Return the active WOD. With ?room=1234 returns that room, otherwise every room."""
    if room:
        record = await run_in_threadpool(store.get_active, room)
        if not record:
            raise HTTPException(status_code=404, detail="No hay WOD activo para esa sala.")
        return record

    records = await run_in_threadpool(store.list_active)
    if not records:
        raise HTTPException(status_code=404, detail="No hay WOD activo.")
    return {"rooms": records}


@app.delete("/api/tv/wod")
async def clear_tv_wod(room: str = Query(..., pattern=r"^\d{4}$")):
    """Clear the active WOD of a room (useful at the end of the class)."""
    removed = await run_in_threadpool(store.clear_room, room)
    if not removed:
        raise HTTPException(status_code=404, detail="No hay WOD activo para esa sala.")

    await manager.broadcast(room, {"type": "clear", "room": room})
    return {"ok": True, "room": room}


@app.websocket("/ws/tv")
async def tv_socket(
    websocket: WebSocket,
    room: Optional[str] = Query(default=None, pattern=r"^\d{4}$"),
):
    """Realtime channel. The TV subscribes with ?room=1234."""
    await manager.connect(websocket, room)
    try:
        if room:
            record = await run_in_threadpool(store.get_active, room)
            if record:
                await websocket.send_json(
                    {
                        "type": "wod",
                        "room": room,
                        "updatedAt": record.get("updatedAt"),
                        "data": record,
                    }
                )
            else:
                await websocket.send_json({"type": "no-wod", "room": room})

        while True:
            message = await websocket.receive_text()
            if message.strip().lower() in {"ping", "heartbeat"}:
                await websocket.send_json({"type": "pong"})
    except WebSocketDisconnect:
        pass
    finally:
        await manager.disconnect(websocket, room)


app.include_router(rm.router)
