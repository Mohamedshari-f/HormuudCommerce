"""FastAPI service exposing the trained hybrid recommendation engine and experiment results."""

from __future__ import annotations

import os
import sys
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from dotenv import load_dotenv
from fastapi import Depends, FastAPI, Header, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from datasets.generate_demo_dataset import generate_dataset
from recommendation.engine import engine

load_dotenv(ROOT / ".env")

API_KEY = os.getenv("ML_API_KEY", "dev-internal-key")
CORS_ORIGINS = [o.strip() for o in os.getenv("CORS_ORIGINS", "http://localhost:5000,http://localhost:5173").split(",") if o.strip()]

app = FastAPI(title="Aurora ML Recommendation API", version="1.0.0", description="Content-based, collaborative and hybrid recommendation engine")
app.add_middleware(CORSMiddleware, allow_origins=CORS_ORIGINS, allow_credentials=True, allow_methods=["*"], allow_headers=["*"])


def verify_key(x_internal_api_key: str | None = Header(default=None)) -> str:
    if x_internal_api_key != API_KEY:
        raise HTTPException(status_code=401, detail="Invalid internal API key")
    return x_internal_api_key


class PersonalizedRequest(BaseModel):
    user_id: str | None = None
    session_id: str | None = None
    limit: int = Field(default=8, ge=1, le=30)
    context: str = "homepage"
    exclude_product_ids: list[str] = Field(default_factory=list)
    recent_interactions: list[dict[str, Any]] = Field(default_factory=list)
    category: str | None = None


class ProductRequest(BaseModel):
    product_id: str
    limit: int = Field(default=6, ge=1, le=30)


class TrainRequest(BaseModel):
    snapshot: dict[str, Any]
    config: dict[str, Any] = Field(default_factory=dict)


class ConfigRequest(BaseModel):
    content_weight: float | None = Field(default=None, ge=0.0, le=1.0)
    neighbors: int | None = Field(default=None, ge=1, le=100)


@app.on_event("startup")
def startup() -> None:
    if not engine.ready:
        snapshot = generate_dataset()
        engine.retrain(snapshot)
        print("[ML] Bootstrapped with synthetic benchmark dataset (no trained artifacts found).")


@app.get("/health")
def health():
    info = engine.get_model_info()
    return {"status": "ok", "model_loaded": engine.ready, "trained_at": info.get("trained_at"), "catalog_size": info.get("catalog_size", 0)}


@app.post("/api/v1/recommendations/personalized")
def personalized(req: PersonalizedRequest, _: str = Depends(verify_key)):
    return engine.personalized(
        user_id=req.user_id, session_id=req.session_id, limit=req.limit,
        context=req.context, exclude_product_ids=req.exclude_product_ids,
        recent_interactions=req.recent_interactions, category=req.category,
    )


@app.post("/api/v1/recommendations/similar")
def similar(req: ProductRequest, _: str = Depends(verify_key)):
    return engine.similar(req.product_id, req.limit)


@app.post("/api/v1/recommendations/frequently-bought-together")
def fbt(req: ProductRequest, _: str = Depends(verify_key)):
    return engine.frequently_bought_together(req.product_id, req.limit)


@app.get("/api/v1/recommendations/trending")
def trending(limit: int = Query(default=8, ge=1, le=30)):
    return engine.trending(limit)


@app.get("/api/v1/recommendations/popular")
def popular(limit: int = Query(default=8, ge=1, le=30)):
    return engine.popular(limit)


@app.get("/api/v1/recommendations/cold-start")
def cold_start(limit: int = Query(default=8, ge=1, le=30), category: str | None = None):
    return engine.cold_start(limit, category)


@app.get("/api/v1/analytics/evaluation")
def evaluation(_: str = Depends(verify_key)):
    return engine.get_evaluation()


@app.get("/api/v1/analytics/model")
def model_info(_: str = Depends(verify_key)):
    return engine.get_model_info()


@app.post("/api/v1/admin/train")
def train(req: TrainRequest, _: str = Depends(verify_key)):
    results = engine.retrain(req.snapshot, req.config)
    return {"trained": True, "results": results, "model": engine.get_model_info()}


@app.put("/api/v1/admin/config")
def config(req: ConfigRequest, _: str = Depends(verify_key)):
    return engine.update_config(req.model_dump(exclude_none=True))
