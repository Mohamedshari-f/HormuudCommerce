"""Content-based, collaborative filtering and hybrid recommendation models."""

from __future__ import annotations

from collections import defaultdict
from typing import Any

import numpy as np
from scipy import sparse
from sklearn.decomposition import TruncatedSVD
from sklearn.metrics.pairwise import cosine_similarity

from preprocessing.features import FeatureStore


def _normalize(scores: np.ndarray) -> np.ndarray:
    arr = np.nan_to_num(np.asarray(scores, dtype=float), nan=0.0, posinf=0.0, neginf=0.0)
    lo, hi = float(arr.min()), float(arr.max())
    if hi - lo > 1e-9:
        return (arr - lo) / (hi - lo)
    return np.zeros_like(arr)


def _weighted_profile(tf_idf: sparse.csr_matrix, indices: np.ndarray, weights: np.ndarray) -> sparse.csr_matrix:
    vector = np.asarray(tf_idf[indices].multiply(weights[:, None]).sum(axis=0)).ravel()
    result = sparse.csr_matrix(vector.reshape(1, -1))
    norm = sparse.linalg.norm(result)
    return result / norm if norm > 0 else result


class ContentBasedRecommender:
    """TF-IDF product profiles + weighted user profile cosine scoring."""

    def __init__(self, store: FeatureStore):
        self.store = store
        self.user_profiles: dict[str, sparse.csr_matrix] = {}

    def fit(self, interactions: list[dict[str, Any]]) -> "ContentBasedRecommender":
        pairs: dict[tuple[str, str], float] = defaultdict(float)
        for i in interactions:
            pid = str(i.get("product_id"))
            uid = str(i.get("user_id") or "anonymous")
            if pid in self.store.pid_to_idx:
                pairs[(uid, pid)] += float(i.get("weight") or 1.0)
        by_user: dict[str, list[tuple[int, float]]] = defaultdict(list)
        for (uid, pid), w in pairs.items():
            by_user[uid].append((self.store.pid_to_idx[pid], min(w, 12.0)))
        self.user_profiles.clear()
        for uid, entries in by_user.items():
            idx = np.array([e[0] for e in entries])
            w = np.array([e[1] for e in entries])
            self.user_profiles[uid] = _weighted_profile(self.store.tfidf, idx, w)
        return self

    def profile_for(self, user_id: str | None, recent_interactions: list[dict[str, Any]] | None = None) -> sparse.csr_matrix | None:
        profile = self.user_profiles.get(str(user_id)) if user_id else None
        if recent_interactions:
            extra: dict[str, float] = defaultdict(float)
            for i in recent_interactions:
                pid = str(i.get("product_id"))
                if pid in self.store.pid_to_idx:
                    extra[pid] += float(i.get("weight") or 1.0)
            if extra:
                idx = np.array([self.store.pid_to_idx[p] for p in extra])
                w = np.array([min(v, 12.0) for v in extra.values()])
                delta = _weighted_profile(self.store.tfidf, idx, w)
                profile = (profile + delta) if profile is not None else delta
                norm = sparse.linalg.norm(profile)
                return (profile / norm) if norm > 0 else profile
        return profile

    def score_all(self, user_id: str | None, recent_interactions: list[dict[str, Any]] | None = None) -> np.ndarray:
        profile = self.profile_for(user_id, recent_interactions)
        if profile is None:
            return self.store.popularity.copy()
        sim = (self.store.tfidf @ profile.T).toarray().ravel()
        return _normalize(sim)

    def similar_to_product(self, product_id: str, limit: int = 6) -> list[dict[str, Any]]:
        if product_id not in self.store.pid_to_idx:
            return []
        idx = self.store.pid_to_idx[product_id]
        sim = self.store.content_similarity[idx].toarray().ravel()
        sim[idx] = -1
        top = np.argsort(-sim)[:limit]
        return [{"product_id": self.store.product_ids[j], "score": round(float(sim[j]), 4), "method": "tfidf-cosine"} for j in top if sim[j] > 0]


class CollaborativeFilteringRecommender:
    """User-based + item-based kNN on implicit interaction matrix with SVD smoothing."""

    def __init__(self, store: FeatureStore, neighbors: int = 20, svd_components: int = 20):
        self.store = store
        self.neighbors = neighbors
        self.svd_components = svd_components
        self.matrix: sparse.csr_matrix | None = None
        self.users: list[str] = []
        self.uidx: dict[str, int] = {}
        self.user_similarity: sparse.csr_matrix | None = None
        self.item_similarity: sparse.csr_matrix | None = None
        self.svd_user_factors: np.ndarray | None = None
        self.svd_item_factors: np.ndarray | None = None

    def fit(self, matrix: sparse.csr_matrix, users: list[str], uidx: dict[str, int]) -> "CollaborativeFilteringRecommender":
        self.matrix = matrix.astype(float).tocsr()
        self.users = users
        self.uidx = uidx
        n_users, n_items = matrix.shape
        k = min(self.svd_components, max(2, min(n_users, n_items) - 1))
        if n_users >= 2 and n_items >= 2:
            self.user_similarity = cosine_similarity(matrix, dense_output=False)
            self.item_similarity = cosine_similarity(matrix.T, dense_output=False)
            svd = TruncatedSVD(n_components=k, random_state=42)
            self.svd_user_factors = svd.fit_transform(matrix)
            self.svd_item_factors = svd.components_.T
        return self

    def score_all(self, user_id: str | None, recent_interactions: list[dict[str, Any]] | None = None) -> np.ndarray:
        n_items = len(self.store.product_ids)
        if self.matrix is None or (user_id not in self.uidx and not recent_interactions):
            return np.zeros(n_items)
        user_vector = np.zeros(n_items)
        if user_id in self.uidx:
            u = self.uidx[user_id]
            if self.user_similarity is not None and self.matrix is not None:
                sim = self.user_similarity[u].toarray().ravel().copy()
                sim[u] = 0
                k = min(self.neighbors, int((sim > 0).sum()))
                if k > 0:
                    top = np.argpartition(-sim, k)[:k]
                    weights = sim[top]
                    user_vector = (self.matrix[top].multiply(weights[:, None]).sum(axis=0)).A1
                    denom = weights.sum()
                    if denom > 0:
                        user_vector /= denom
            if self.item_similarity is not None and self.matrix is not None:
                own = self.matrix[u].toarray().ravel()
                item_scores = (self.item_similarity @ own)
                denom = np.abs(own).sum()
                if denom > 0:
                    item_scores /= denom
                user_vector = 0.65 * user_vector + 0.35 * item_scores
            if self.svd_user_factors is not None and self.svd_item_factors is not None:
                latent = self.svd_user_factors[u] @ self.svd_item_factors.T
                user_vector = 0.85 * user_vector + 0.15 * latent
        if recent_interactions:
            for i in recent_interactions:
                pid = str(i.get("product_id"))
                if pid in self.store.pid_to_idx:
                    idx = self.store.pid_to_idx[pid]
                    col = self.item_similarity[idx].toarray().ravel() if self.item_similarity is not None else np.zeros(n_items)
                    user_vector += float(i.get("weight") or 1.0) * (0.2 * col + 0.01)
        return _normalize(user_vector)

    def predict_rating(self, user_id: str, product_id: str, rating_matrix: sparse.csr_matrix, uidx: dict[str, int]) -> float | None:
        """SVD-based explicit rating prediction for RMSE evaluation."""
        if user_id not in uidx or product_id not in self.store.pid_to_idx or self.svd_user_factors is None or self.svd_item_factors is None:
            return None
        u = uidx[user_id]
        j = self.store.pid_to_idx[product_id]
        return float(np.clip(self.svd_user_factors[u] @ self.svd_item_factors[j], 1.0, 5.0))


class HybridRecommender:
    """Weighted score fusion of content-based and collaborative filtering with cold-start strategies."""

    def __init__(self, store: FeatureStore, content_weight: float = 0.4, neighbors: int = 20):
        self.store = store
        self.content_weight = content_weight
        self.neighbors = neighbors
        self.content = ContentBasedRecommender(store)
        self.collab = CollaborativeFilteringRecommender(store, neighbors=neighbors)
        self.interaction_count_by_user: dict[str, int] = {}

    def fit(self, train_interactions: list[dict[str, Any]], train_matrix: sparse.csr_matrix, users: list[str], uidx: dict[str, int]) -> "HybridRecommender":
        counts: dict[str, int] = defaultdict(int)
        for i in train_interactions:
            counts[str(i.get("user_id") or "anonymous")] += 1
        self.interaction_count_by_user = dict(counts)
        self.content.fit(train_interactions)
        self.collab.fit(train_matrix, users, uidx)
        return self

    def effective_content_weight(self, user_id: str | None) -> float:
        n = self.interaction_count_by_user.get(str(user_id), 0)
        sparsity_boost = (1.0 - min(1.0, n / 6.0)) * (1.0 - self.content_weight)
        return min(1.0, self.content_weight + sparsity_boost)

    def score_all(self, user_id: str | None, recent_interactions: list[dict[str, Any]] | None = None) -> np.ndarray:
        c = self.content.score_all(user_id, recent_interactions)
        cf = self.collab.score_all(user_id, recent_interactions)
        n = self.interaction_count_by_user.get(str(user_id), 0) + len(recent_interactions or [])
        if n == 0:
            return self.cold_start_scores()
        alpha = self.effective_content_weight(user_id)
        hybrid = alpha * c + (1.0 - alpha) * cf + 0.02 * self.store.popularity
        return _normalize(hybrid)

    def cold_start_scores(self, category: str | None = None) -> np.ndarray:
        score = 0.55 * self.store.popularity + 0.30 * self.store.trending + 0.15 * np.array([
            1.0 if p.get("rating_average", 0) >= 4.5 else 0.5 for p in self.store.products
        ])
        if category:
            cat = str(category)
            boost = np.array([1.35 if self.store.category_by_pid[p] == cat else 1.0 for p in self.store.product_ids])
            score = score * boost
        return _normalize(score)

    def recommend(
        self,
        user_id: str | None,
        limit: int = 8,
        exclude_ids: set[str] | None = None,
        recent_interactions: list[dict[str, Any]] | None = None,
        category: str | None = None,
    ) -> dict[str, Any]:
        cold_start = not user_id or (self.interaction_count_by_user.get(str(user_id), 0) == 0 and not recent_interactions)
        scores = self.cold_start_scores(category) if cold_start else self.score_all(user_id, recent_interactions)
        c = self.content.score_all(user_id, recent_interactions)
        cf = self.collab.score_all(user_id, recent_interactions)
        alpha = self.effective_content_weight(user_id)
        exclude = exclude_ids or set()
        ranked: list[dict[str, Any]] = []
        for idx in np.argsort(-scores):
            pid = self.store.product_ids[idx]
            if pid in exclude:
                continue
            ranked.append({
                "product_id": pid,
                "score": round(float(scores[idx]), 4),
                "method": "cold-start-popularity-diversity" if cold_start else (
                    "hybrid-content-dominated" if alpha >= 0.6 else "hybrid-collaborative-dominated"
                ),
                "components": {"content": round(float(c[idx]), 4), "collaborative": round(float(cf[idx]), 4), "content_weight": round(alpha, 3)},
            })
            if len(ranked) >= limit:
                break
        return {
            "strategy": "new-user" if cold_start else "hybrid",
            "algorithm": f"hybrid-v1(tf-idf+knn-alpha={self.content_weight})",
            "cold_start": cold_start,
            "items": ranked,
            "explanation": (
                "No prior interactions: ranked by popularity, recent trend and rating with category diversity."
                if cold_start else
                f"Fused TF-IDF content profile (weight {alpha:.2f}) with user/item kNN collaborative scores."
            ),
        }

    def similar_products(self, product_id: str, limit: int = 6) -> list[dict[str, Any]]:
        items = self.content.similar_to_product(product_id, limit * 2)
        pid_idx = self.store.pid_to_idx.get(product_id)
        if pid_idx is not None and self.collab.item_similarity is not None:
            cf_sim = self.collab.item_similarity[pid_idx].toarray().ravel()
            cf_sim[pid_idx] = 0
            cf_map = {self.store.product_ids[j]: float(cf_sim[j]) for j in np.argsort(-cf_sim)[:limit * 2] if cf_sim[j] > 0}
            for item in items:
                item["score"] = round(0.7 * item["score"] + 0.3 * cf_map.get(item["product_id"], 0.0), 4)
                item["method"] = "content+item-knn"
            items.sort(key=lambda x: -x["score"])
        return items[:limit]

    def frequently_bought_together(self, product_id: str, limit: int = 4) -> list[dict[str, Any]]:
        if product_id not in self.store.pid_to_idx:
            return []
        idx = self.store.pid_to_idx[product_id]
        row = self.store.co_occurrence[idx].toarray().ravel()
        row[idx] = 0
        top = np.argsort(-row)[:limit]
        return [{"product_id": self.store.product_ids[j], "score": round(float(row[j]), 4), "frequency": int(row[j]), "method": "co-occurrence"} for j in top if row[j] > 0]

    def trending(self, limit: int = 8) -> list[dict[str, Any]]:
        scores = 0.7 * self.store.trending + 0.3 * self.store.popularity
        return [{"product_id": self.store.product_ids[j], "score": round(float(scores[j]), 4), "method": "interaction-velocity"} for j in np.argsort(-scores)[:limit]]

    def popular(self, limit: int = 8) -> list[dict[str, Any]]:
        return [{"product_id": self.store.product_ids[j], "score": round(float(self.store.popularity[j]), 4), "method": "popularity"} for j in np.argsort(-self.store.popularity)[:limit]]
