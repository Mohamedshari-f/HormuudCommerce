"""Ranking and rating evaluation metrics computed from actual train/test experiments."""

from __future__ import annotations

import math
from collections import defaultdict
from typing import Any, Callable

import numpy as np
from scipy import sparse
from sklearn.decomposition import TruncatedSVD

from preprocessing.features import FeatureStore


def precision_at_k(recommended: list[str], relevant: set[str], k: int) -> float:
    if k <= 0 or not recommended:
        return 0.0
    top = recommended[:k]
    return sum(1 for item in top if item in relevant) / k


def recall_at_k(recommended: list[str], relevant: set[str], k: int) -> float:
    if not relevant:
        return 0.0
    top = recommended[:k]
    return sum(1 for item in top if item in relevant) / len(relevant)


def f1_at_k(recommended: list[str], relevant: set[str], k: int) -> float:
    p, r = precision_at_k(recommended, relevant, k), recall_at_k(recommended, relevant, k)
    return 2 * p * r / (p + r) if (p + r) > 0 else 0.0


def average_precision_at_k(recommended: list[str], relevant: set[str], k: int) -> float:
    if not relevant:
        return 0.0
    hits = 0
    score = 0.0
    for rank, item in enumerate(recommended[:k], start=1):
        if item in relevant:
            hits += 1
            score += hits / rank
    return score / min(len(relevant), k)


def dcg_at_k(recommended: list[str], relevance: dict[str, float], k: int) -> float:
    return sum((2 ** float(relevance.get(item, 0)) - 1) / math.log2(rank + 1)
               for rank, item in enumerate(recommended[:k], start=1))


def ndcg_at_k(recommended: list[str], relevance: dict[str, float], k: int) -> float:
    ideal = dcg_at_k(sorted(relevance, key=lambda x: -relevance[x]), relevance, k)
    if ideal <= 0:
        return 0.0
    return dcg_at_k(recommended, relevance, k) / ideal


def rmse(predictions: list[float], actuals: list[float]) -> float | None:
    if not predictions:
        return None
    return float(math.sqrt(sum((p - a) ** 2 for p, a in zip(predictions, actuals)) / len(predictions)))


def coverage(recommended_lists: list[list[str]], catalog_size: int) -> float:
    if catalog_size <= 0:
        return 0.0
    seen = {item for recs in recommended_lists for item in recs}
    return len(seen) / catalog_size


def diversity(recommended_lists: list[list[str]], store: FeatureStore) -> float:
    """Mean intra-list content dissimilarity (1 - cosine similarity) over all evaluated users."""
    values = []
    for recs in recommended_lists:
        idxs = [store.pid_to_idx[p] for p in recs if p in store.pid_to_idx]
        if len(idxs) < 2:
            continue
        sim = store.content_similarity[idxs][:, idxs].toarray()
        upper = sim[np.triu_indices(len(idxs), k=1)]
        values.append(float(1.0 - upper.mean()))
    return float(np.mean(values)) if values else 0.0


def compute_rating_rmse(
    store: FeatureStore,
    train_interactions: list[dict[str, Any]],
    held_out_ratings: dict[str, dict[str, float]],
    n_components: int = 15,
    regularization: float = 5.0,
) -> float | None:
    """Regularized biased baseline + TruncatedSVD on residuals; RMSE on held-out ratings."""
    pairs: dict[tuple[str, str], list[float]] = defaultdict(list)
    for i in train_interactions:
        if i.get("rating") is not None and str(i["product_id"]) in store.pid_to_idx:
            pairs[(str(i["user_id"]), str(i["product_id"]))].append(float(i["rating"]))
    if len(pairs) < 10:
        return None
    all_values = [v for vals in pairs.values() for v in vals]
    mu = float(np.mean(all_values))
    user_dev: dict[str, float] = defaultdict(float)
    item_dev: dict[str, float] = defaultdict(float)
    user_n: dict[str, int] = defaultdict(int)
    item_n: dict[str, int] = defaultdict(int)
    for (u, p), vals in pairs.items():
        for v in vals:
            user_dev[u] += v - mu
            item_dev[p] += v - mu
            user_n[u] += 1
            item_n[p] += 1
    bu = {u: user_dev[u] / (user_n[u] + regularization) for u in user_dev}
    bi = {p: item_dev[p] / (item_n[p] + regularization) for p in item_dev}
    baseline = {(u, p): mu + bu.get(u, 0.0) + bi.get(p, 0.0) for (u, p) in pairs}

    users = sorted({u for u, _ in pairs})
    uidx = {u: k for k, u in enumerate(users)}
    rows = [uidx[u] for u, _ in pairs]
    cols = [store.pid_to_idx[p] for _, p in pairs]
    data = [float(np.mean(vals)) - baseline[(u, p)] for (u, p), vals in pairs.items()]
    residual = sparse.csr_matrix((data, (rows, cols)), shape=(len(users), len(store.product_ids)), dtype=float)
    k = min(n_components, max(2, min(residual.shape) - 1))
    svd = TruncatedSVD(n_components=k, random_state=42)
    user_factors = svd.fit_transform(residual)
    item_factors = svd.components_.T

    preds, actuals = [], []
    for uid, ratings in held_out_ratings.items():
        if uid not in uidx:
            continue
        u = uidx[uid]
        for pid, rating in ratings.items():
            if pid in store.pid_to_idx:
                j = store.pid_to_idx[pid]
                prediction = mu + bu.get(uid, 0.0) + bi.get(pid, 0.0) + float(user_factors[u] @ item_factors[j])
                preds.append(float(np.clip(prediction, 1.0, 5.0)))
                actuals.append(float(rating))
    return rmse(preds, actuals)


def evaluate_ranker(
    recommender_fn: Callable[[str], list[str]],
    relevant_by_user: dict[str, set[str]],
    graded_by_user: dict[str, dict[str, float]],
    store: FeatureStore,
    k: int = 10,
) -> dict[str, float]:
    evaluated = [u for u, rel in relevant_by_user.items() if rel]
    if not evaluated:
        return {"precision@k": 0.0, "recall@k": 0.0, "f1@k": 0.0, "map@k": 0.0, "ndcg@k": 0.0, "coverage": 0.0, "diversity": 0.0, "evaluated_users": 0}
    lists = [recommender_fn(u)[:k] for u in evaluated]
    return {
        "precision@k": float(np.mean([precision_at_k(recs, relevant_by_user[u], k) for u, recs in zip(evaluated, lists)])),
        "recall@k": float(np.mean([recall_at_k(recs, relevant_by_user[u], k) for u, recs in zip(evaluated, lists)])),
        "f1@k": float(np.mean([f1_at_k(recs, relevant_by_user[u], k) for u, recs in zip(evaluated, lists)])),
        "map@k": float(np.mean([average_precision_at_k(recs, relevant_by_user[u], k) for u, recs in zip(evaluated, lists)])),
        "ndcg@k": float(np.mean([ndcg_at_k(recs, graded_by_user.get(u, {}), k) for u, recs in zip(evaluated, lists)])),
        "coverage": coverage(lists, len(store.product_ids)),
        "diversity": diversity(lists, store),
        "evaluated_users": len(evaluated),
    }
