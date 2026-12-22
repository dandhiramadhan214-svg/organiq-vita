from __future__ import annotations

from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware

from .database import ensure_initialized, seed_if_empty
from .ml import ml_engine
from .routes import router


@asynccontextmanager
async def lifespan(app: FastAPI):
    ml_engine.ensure_loaded()
    seed_if_empty(ml_engine)
    yield


app = FastAPI(
    title="OrganiQ Vita — Smart Organic Farming API",
    description="Backend ringan (pure-Python tree inference) untuk pemantauan tanah, risiko OPT, kompos, dan jejak audit SNI 6729.",
    version="2.1.0",
    lifespan=lifespan,
)


@app.middleware("http")
async def ensure_ready_middleware(request: Request, call_next):
    # Safe lazy bootstrap for serverless cold starts (Vercel)
    ensure_initialized(ml_engine)
    return await call_next(request)


app.add_middleware(GZipMiddleware, minimum_size=500)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(router)
