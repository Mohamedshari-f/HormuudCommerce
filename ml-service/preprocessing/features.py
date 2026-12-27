"""Feature engineering and temporal train/test splitting for recommendation experiments."""

from __future__ import annotations

from collections import defaultdict
from datetime import datetime
from typing import Any

import numpy as np
from scipy import sparse
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

POSITIVE_TYPES = {"purchase", "add_to_cart", "wishlist", "rating"}
STRONG_TYPES = {"purchase", "add_to_cart", "wishlist"}


def product_text(product: dict[str, Any]) -> str:
    attrs = product.get("attributes") or {}
    attr_text = " ".join(f"{k} {v}" for k, v in attrs.items())
    parts = [
        product.get("name", ""),
        product.get("category_name", ""),
        product.get("brand_name", ""),
        product.get("short_description", ""),
        product.get("description", ""),
        " ".join(product.get("tags") or []),
        attr_text,
    ]
    return " ".join(str(p) for p in parts)


class FeatureStore:
    """Builds TF-IDF content features and implicit interaction matrices."""

    def __init__(self, products: list[dict[str, Any]], interactions: list[dict[str, Any]]):
        self.products = [p for p in products if p.get("is_active", True)]
        self.product_ids = [str(p["product_id"]) for p in self.products]
        self.pid_to_idx = {pid: i for i, pid in enumerate(self.product_ids)}
        self.category_by_pid = {str(p["product_id"]): str(p.get("category") or p.get("category_name") or "") for p in self.products}
        self.interactions = [i for i in interactions if str(i.get("product_id")) in self.pid_to_idx]

        corpus = [product_text(p) for p in self.products]
        self.vectorizer = TfidfVectorizer(
            ngram_range=(1, 2),
            min_df=1,
            max_features=12000,
            sublinear_tf=True,
            stop_words="english",
        )
        self.tfidf = self.vectorizer.fit_transform(corpus)
        self.content_similarity = cosine_similarity(self.tfidf, dense_output=False)

        self.popularity = np.zeros(len(self.products), dtype=float)
        self.trending = np.zeros(len(self.products), dtype=float)
        self.co_occurrence = sparse.csr_matrix((len(self.products), len(self.products)), dtype=float)
        self._compute_statistics()

    def _compute_statistics(self) -> None:
        now = datetime.now()
        by_user: dict[str, list[tuple[str, float, str, datetime]]] = defaultdict(list)
        for i in self.interactions:
            pid = str(i["product_id"])
            idx = self.pid_to_idx[pid]
            uid = str(i.get("user_id") or "anonymous")
            weight = float(i.get("weight") or 1.0)
            try:
                ts = datetime.fromisoformat(str(i["created_at"]).replace("Z", "+00:00")).replace(tzinfo=None)
            except (ValueError, TypeError):
                ts = now
            by_user[uid].append((pid, weight, i.get("type", "view"), ts))
            self.popularity[idx] += weight
            if (now - ts).days <= 30:
                self.trending[idx] += weight

        max_pop = float(self.popularity.max()) if self.popularity.size else 1.0
        max_trend = float(self.trending.max()) if self.trending.size else 1.0
        self.popularity = self.popularity / max(max_pop, 1e-9)
        self.trending = self.trending / max(max_trend, 1e-9)

        product_sold = {str(p["product_id"]): float(p.get("sold_count") or 0) for p in self.products}
        coo_rows: list[int] = []
        coo_cols: list[int] = []
        for uid, events in by_user.items():
            buy_like = sorted({pid for pid, _, t, _ in events if t in STRONG_TYPES or t == "purchase"})
            if len(buy_like) > 1:
                for a in buy_like:
                    for b in buy_like:
                        if a != b:
                            coo_rows.append(self.pid_to_idx[a])
                            coo_cols.append(self.pid_to_idx[b])
            for pid, _, _, _ in events:
                self.popularity[self.pid_to_idx[pid]] += 0.01 * product_sold.get(pid, 0)
        if coo_rows:
            self.co_occurrence = sparse.csr_matrix(
                (np.ones(len(coo_rows)), (coo_rows, coo_cols)),
                shape=(len(self.products), len(self.products)),
                dtype=float,
            )
        max_pop = float(self.popularity.max()) if self.popularity.size else 1.0
        self.popularity /= max(max_pop, 1e-9)

    def build_user_item_matrix(self, interactions: list[dict[str, Any]]) -> tuple[sparse.csr_matrix, list[str], dict[str, int]]:
        """Aggregate interaction confidence weights into a sparse user x product matrix."""
        pairs: dict[tuple[str, str], float] = defaultdict(float)
        users: list[str] = []
        for i in interactions:
            pid = str(i.get("product_id"))
            if pid not in self.pid_to_idx:
                continue
            uid = str(i.get("user_id") or "anonymous")
            pairs[(uid, pid)] += float(i.get("weight") or 1.0)
            if uid not in users:
                users.append(uid)
        users.sort()
        uidx = {u: k for k, u in enumerate(users)}
        rows = [uidx[u] for u, _ in pairs.keys()]
        cols = [self.pid_to_idx[p] for _, p in pairs.keys()]
        data = [min(v, 12.0) for v in pairs.values()]
        matrix = sparse.csr_matrix((data, (rows, cols)), shape=(len(users), len(self.products)), dtype=float)
        return matrix, users, uidx

    def build_rating_matrix(self, interactions: list[dict[str, Any]]) -> tuple[sparse.csr_matrix, list[str], dict[str, int]]:
        """Average explicit user ratings into a sparse matrix for RMSE evaluation."""
        ratings: dict[tuple[str, str], list[float]] = defaultdict(list)
        users: list[str] = []
        for i in interactions:
            if i.get("rating") is None:
                continue
            pid = str(i.get("product_id"))
            uid = str(i.get("user_id") or "anonymous")
            if pid not in self.pid_to_idx:
                continue
            ratings[(uid, pid)].append(float(i["rating"]))
            if uid not in users:
                users.append(uid)
        users.sort()
        uidx = {u: k for k, u in enumerate(users)}
        rows = [uidx[u] for u, _ in ratings.keys()]
        cols = [self.pid_to_idx[p] for _, p in ratings.keys()]
        data = [sum(v) / len(v) for v in ratings.values()]
        return sparse.csr_matrix((data, (rows, cols)), shape=(len(users), len(self.products)), dtype=float), users, uidx


def temporal_split(interactions: list[dict[str, Any]], train_ratio: float = 0.8):
    """Chronological per-user split: earliest train_ratio of events for training, remainder held out."""
    by_user: dict[str, list[dict[str, Any]]] = defaultdict(list)
    for i in interactions:
        by_user[str(i.get("user_id") or "anonymous")].append(i)

    train: list[dict[str, Any]] = []
    test: list[dict[str, Any]] = []
    relevant_by_user: dict[str, set[str]] = defaultdict(set)
    ratings_by_user: dict[str, dict[str, float]] = defaultdict(dict)

    for uid, events in by_user.items():
        events = sorted(events, key=lambda x: str(x.get("created_at") or ""))
        cut = max(1, int(len(events) * train_ratio)) if len(events) > 1 else 1
        tr, te = events[:cut], events[cut:]
        train.extend(tr)
        test.extend(te)
        for i in te:
            pid = str(i["product_id"])
            if i.get("type") in POSITIVE_TYPES and (i.get("rating") is None or float(i["rating"]) >= 4):
                relevant_by_user[uid].add(pid)
            if i.get("rating") is not None:
                ratings_by_user[uid][pid] = float(i["rating"])
    return train, test, relevant_by_user, ratings_by_user
