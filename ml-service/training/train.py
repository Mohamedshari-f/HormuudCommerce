"""Training and experimental evaluation pipeline for the hybrid recommendation engine."""

from __future__ import annotations

import argparse
import json
import pickle
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from datasets.export_from_mongodb import export_snapshot
from datasets.generate_demo_dataset import generate_dataset
from evaluation.metrics import compute_rating_rmse, evaluate_ranker
from models.recommenders import ContentBasedRecommender, CollaborativeFilteringRecommender, HybridRecommender
from preprocessing.features import FeatureStore, temporal_split

ARTIFACTS = ROOT / "artifacts"
DATASETS = ROOT / "datasets"


def load_snapshot(source: str, mongo_uri: str, db_name: str) -> dict[str, Any]:
    if source == "mongodb":
        return export_snapshot(mongo_uri, db_name, DATASETS / "latest_snapshot.json")
    if source == "synthetic":
        data = generate_dataset()
        (DATASETS / "synthetic_benchmark.json").write_text(json.dumps(data, indent=2), encoding="utf-8")
        return data
    path = Path(source)
    if not path.is_absolute():
        path = ROOT / source
    if not path.exists():
        raise FileNotFoundError(f"Snapshot not found: {path}. Run with --source mongodb or --source synthetic first.")
    return json.loads(path.read_text(encoding="utf-8"))


def train_and_evaluate(
    snapshot: dict[str, Any],
    *,
    k: int = 10,
    train_ratio: float = 0.8,
    content_weight: float = 0.4,
    neighbors: int = 20,
) -> dict[str, Any]:
    products = snapshot["products"]
    interactions = snapshot["interactions"]
    store = FeatureStore(products, interactions)
    train, test, relevant_by_user, ratings_by_user = temporal_split(interactions, train_ratio)

    train_matrix, users, uidx = store.build_user_item_matrix(train)
    content = ContentBasedRecommender(store).fit(train)
    collab = CollaborativeFilteringRecommender(store, neighbors=neighbors).fit(train_matrix, users, uidx)
    hybrid = HybridRecommender(store, content_weight=content_weight, neighbors=neighbors).fit(train, train_matrix, users, uidx)

    graded_by_user = {
        u: {pid: 1.0 + min(4.0, sum(float(i.get("weight") or 1) for i in test
                                    if str(i.get("user_id")) == u and str(i["product_id"]) == pid) / 8.0)
            for pid in rel}
        for u, rel in relevant_by_user.items()
    }

    rankers = {
        "Content-Based Filtering": lambda u: [x for x in sorted(store.product_ids, key=lambda p: -content.score_all(u)[store.pid_to_idx[p]])],
        "Collaborative Filtering": lambda u: [x for x in sorted(store.product_ids, key=lambda p: -collab.score_all(u)[store.pid_to_idx[p]])],
        "Hybrid Recommendation": lambda u: [x for x in sorted(store.product_ids, key=lambda p: -hybrid.score_all(u)[store.pid_to_idx[p]])],
    }
    comparison = {name: evaluate_ranker(fn, relevant_by_user, graded_by_user, store, k) for name, fn in rankers.items()}
    rating_rmse = compute_rating_rmse(store, train, ratings_by_user)

    results = {
        "experiment_id": f"exp-{datetime.now(timezone.utc).strftime('%Y%m%d%H%M%S')}",
        "trained_at": datetime.now(timezone.utc).isoformat(),
        "dataset": {
            "source": snapshot.get("source", "uploaded-snapshot"),
            "demo_data": bool(snapshot.get("demo_data", True)),
            "products": len(store.product_ids),
            "users": len(users),
            "interactions_total": len(interactions),
            "interactions_train": len(train),
            "interactions_test": len(test),
            "explicit_ratings": sum(1 for i in interactions if i.get("rating") is not None),
        },
        "protocol": {
            "split": "chronological per-user 80/20 (earliest 80% train, latest 20% held-out test)",
            "train_ratio": train_ratio,
            "k": k,
            "relevance_definition": "held-out positive interaction (purchase, add_to_cart, wishlist or rating >= 4)",
            "graded_relevance": "log-scaled interaction confidence weight mapped to [1, 5] for NDCG",
        },
        "algorithms": {
            "content_based": {"vectorizer": "TfidfVectorizer(1,2 grams, sublinear_tf, english stopwords)", "similarity": "cosine", "user_profile": "weight-normalized TF-IDF centroid"},
            "collaborative_filtering": {"method": "user-kNN + item-kNN + TruncatedSVD latent factors", "neighbors": neighbors, "svd_components": 20, "similarity": "cosine on implicit confidence matrix"},
            "hybrid": {"fusion": "weighted linear score fusion with sparsity-adaptive content weight", "content_weight": content_weight, "collaborative_weight": round(1 - content_weight, 3), "cold_start": "popularity + 30-day trend + rating + category diversity"},
        },
        "comparison": comparison,
        "rating_prediction": {"metric": "RMSE", "model": "regularized biased baseline + TruncatedSVD on rating residuals (lambda=5)", "value": rating_rmse, "note": "null when fewer than 10 training ratings exist"},
        "best_model": max(comparison, key=lambda name: comparison[name]["ndcg@k"]),
    }
    artifacts = {"store": store, "content": content, "collab": collab, "hybrid": hybrid, "results": results}
    ARTIFACTS.mkdir(parents=True, exist_ok=True)
    with (ARTIFACTS / "model.pkl").open("wb") as fh:
        pickle.dump(artifacts, fh, protocol=pickle.HIGHEST_PROTOCOL)
    (ARTIFACTS / "evaluation_results.json").write_text(json.dumps(results, indent=2), encoding="utf-8")
    docs_dir = ROOT.parent / "documentation" / "research-results"
    (docs_dir / "experiments").mkdir(parents=True, exist_ok=True)
    (docs_dir / "experiments" / f"{results['experiment_id']}.json").write_text(json.dumps(results, indent=2), encoding="utf-8")
    (docs_dir / "experimental-results.json").write_text(json.dumps(results, indent=2), encoding="utf-8")
    return results


def print_report(results: dict[str, Any]) -> None:
    ds = results["dataset"]
    print(f"\n=== ML Experiment {results['experiment_id']} ({ds['source']}) ===")
    print(f"Products: {ds['products']} | Users: {ds['users']} | Interactions: {ds['interactions_total']} (train {ds['interactions_train']} / test {ds['interactions_test']})")
    print(f"Split: {results['protocol']['split']} | K={results['protocol']['k']}")
    header = f"{'Model':<28}{'P@K':>8}{'R@K':>8}{'F1@K':>8}{'MAP@K':>8}{'NDCG@K':>8}{'Cov':>8}{'Div':>8}"
    print(header)
    print("-" * len(header))
    for name, m in results["comparison"].items():
        print(f"{name:<28}{m['precision@k']:>8.4f}{m['recall@k']:>8.4f}{m['f1@k']:>8.4f}{m['map@k']:>8.4f}{m['ndcg@k']:>8.4f}{m['coverage']:>8.4f}{m['diversity']:>8.4f}")
    print(f"Rating RMSE: {results['rating_prediction']['value']}")
    print(f"Best model by NDCG@{results['protocol']['k']}: {results['best_model']}\n")


def main() -> None:
    ap = argparse.ArgumentParser(description="Train and evaluate hybrid recommendation models")
    ap.add_argument("--source", default="datasets/latest_snapshot.json", help="path to snapshot JSON, 'mongodb' or 'synthetic'")
    ap.add_argument("--mongo-uri", default="mongodb://127.0.0.1:27017/aurora_commerce")
    ap.add_argument("--db", default="aurora_commerce")
    ap.add_argument("--k", type=int, default=10)
    ap.add_argument("--split", type=float, default=0.8)
    ap.add_argument("--content-weight", type=float, default=0.4)
    ap.add_argument("--neighbors", type=int, default=20)
    args = ap.parse_args()
    snapshot = load_snapshot(args.source, args.mongo_uri, args.db)
    results = train_and_evaluate(
        snapshot, k=args.k, train_ratio=args.split, content_weight=args.content_weight, neighbors=args.neighbors
    )
    print_report(results)


if __name__ == "__main__":
    main()
