"""Thin FastAPI entry point wiring CORS, startup services, and health probes."""

from __future__ import annotations

from contextlib import asynccontextmanager
from typing import AsyncIterator

import httpx
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware

from .config import CORS_ORIGINS, OLLAMA_BASE_URL, OLLAMA_CHAT_MODEL, OLLAMA_EMBED_MODEL
from .routes_ai import build_ai_router
from .routes_core import build_core_router
from .services import create_services


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    """Initialize SQLite, seed data, Random Forest, and RL policy on startup."""
    services = create_services()
    app.state.services = services
    try:
        yield
    finally:
        services.db.close()


app = FastAPI(
    title="AegisLearn AI API",
    version="1.0.0",
    description="Academic Risk Prediction, RL Intervention & Local Ollama+FAISS RAG Tutor",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(build_core_router())
app.include_router(build_ai_router())


@app.get("/api/health")
async def health(request: Request) -> dict:
    """Report database readiness and local Ollama model availability."""
    svc = request.app.state.services
    users_row = svc.db.fetch_one("SELECT COUNT(*) AS cnt FROM users")
    ollama_online = False
    models: list[str] = []
    try:
        async with httpx.AsyncClient(timeout=2.0) as client:
            resp = await client.get(f"{OLLAMA_BASE_URL}/api/tags")
            if resp.status_code == 200:
                ollama_online = True
                models = [m.get("name", "") for m in resp.json().get("models", [])]
    except Exception:
        pass

    return {
        "status": "ok",
        "db_users": users_row["cnt"] if users_row else 0,
        "rf_trained": svc.risk_engine.is_trained,
        "rl_episodes": svc.rl_agent.episodes_trained,
        "ollama_online": ollama_online,
        "ollama_url": OLLAMA_BASE_URL,
        "required_models": [OLLAMA_CHAT_MODEL, OLLAMA_EMBED_MODEL],
        "installed_models": models,
    }
