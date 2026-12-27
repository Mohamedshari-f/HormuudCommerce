"""Runtime recommendation engine serving trained artifacts with online interaction adaptation."""

from __future__ import annotations

import copy
import pickle
import sys
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from training.train import ARTIFACTS, train_and_evaluate


class RecommendationEngine:
    def __init__(self):
        self.artifacts: dict[str, Any] | None = None
        self.load()

    def load(self) -> bool:
        path = ARTIFACTS / "model.pkl"
        if not path.exists():
            return False
        with path.open("rb") as fh:
            self.artifacts = pickle.load(fh)
        return True

    @property
    def ready(self) -> bool:
        return self.artifacts is not None

    def retrain(self, snapshot: dict[str, Any], config: dict[str, Any] | None = None) -> dict[str, Any]:
        cfg = config or {}
        if self.artifacts:
            existing = self.artifacts["results"]["algorithms"]["hybrid"]
            cfg.setdefault("content_weight", existing.get("content_weight", 0.4))
            cfg.setdefault("neighbors", existing.get("neighbors", 20))
        results = train_and_evaluate(
            snapshot,
            k=int(cfg.get("k", 10)),
            train_ratio=float(cfg.get("train_ratio", 0.8)),
            content_weight=float(cfg.get("content_weight", 0.4)),
            neighbors=int(cfg.get("neighbors", 20)),
        )
        self.load()
        return results

    def update_config(self, config: dict[str, Any]) -> dict[str, Any]:
        if not self.ready:
            raise RuntimeError("No trained model available")
        hybrid = self.artifacts["hybrid"]
        if "content_weight" in config:
            hybrid.content_weight = float(config["content_weight"])
        if "neighbors" in config:
            hybrid.collab.neighbors = int(config["neighbors"])
        self.artifacts["results"]["algorithms"]["hybrid"]["content_weight"] = hybrid.content_weight
        self.artifacts["results"]["algorithms"]["hybrid"]["collaborative_weight"] = round(1 - hybrid.content_weight, 3)
        self.artifacts["results"]["algorithms"]["hybrid"]["neighbors"] = hybrid.collab.neighbors
        with (ARTIFACTS / "model.pkl").open("wb") as fh:
            pickle.dump(self.artifacts, fh, protocol=pickle.HIGHEST_PROTOCOL)
        return self.get_model_info()

    def get_model_info(self) -> dict[str, Any]:
        if not self.ready:
            return {"ready": False}
        r = self.artifacts["results"]
        return {
            "ready": True,
            "trained_at": r["trained_at"],
            "experiment_id": r["experiment_id"],
            "dataset": r["dataset"],
            "protocol": r["protocol"],
            "algorithms": r["algorithms"],
            "rating_prediction": r["rating_prediction"],
            "best_model": r["best_model"],
            "vocabulary_size": len(self.artifacts["store"].vectorizer.vocabulary_),
            "catalog_size": len(self.artifacts["store"].product_ids),
        }

    def get_evaluation(self) -> dict[str, Any]:
        if not self.ready:
            return {"available": False, "error": "Model not trained"}
        return copy.deepcopy(self.artifacts["results"])

    def personalized(
        self,
        user_id: str | None = None,
        session_id: str | None = None,
        limit: int = 8,
        context: str = "homepage",
        exclude_product_ids: list[str] | None = None,
        recent_interactions: list[dict[str, Any]] | None = None,
        category: str | None = None,
    ) -> dict[str, Any]:
        hybrid = self.artifacts["hybrid"]
        uid = user_id or (f"session:{session_id}" if session_id else None)
        result = hybrid.recommend(
            uid,
            limit=limit,
            exclude_ids=set(exclude_product_ids or []),
            recent_interactions=recent_interactions,
            category=category,
        )
        result["algorithm"] = "hybrid-v1(tf-idf+knn+svd)"
        result["context"] = context
        return result

    def similar(self, product_id: str, limit: int = 6) -> dict[str, Any]:
        return {"items": self.artifacts["hybrid"].similar_products(product_id, limit), "algorithm": "content-tfidf+item-knn"}

    def frequently_bought_together(self, product_id: str, limit: int = 4) -> dict[str, Any]:
        return {"items": self.artifacts["hybrid"].frequently_bought_together(product_id, limit), "algorithm": "co-occurrence"}

    def trending(self, limit: int = 8) -> dict[str, Any]:
        return {"items": self.artifacts["hybrid"].trending(limit), "algorithm": "interaction-velocity"}

    def popular(self, limit: int = 8) -> dict[str, Any]:
        return {"items": self.artifacts["hybrid"].popular(limit), "algorithm": "popularity-ranking"}

    def cold_start(self, limit: int = 8, category: str | None = None) -> dict[str, Any]:
        store = self.artifacts["store"]
        scores = self.artifacts["hybrid"].cold_start_scores(category)
        items = [
            {"product_id": store.product_ids[j], "score": round(float(scores[j]), 4), "method": "cold-start-popularity-diversity"}
            for j in sorted(range(len(scores)), key=lambda x: -scores[x])[:limit]
        ]
        return {"items": items, "strategy": "new-user", "cold_start": True, "algorithm": "popularity-trend-rating"}


engine = RecommendationEngine()
