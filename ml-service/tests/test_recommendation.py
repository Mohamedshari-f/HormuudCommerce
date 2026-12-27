import math
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from evaluation.metrics import average_precision_at_k, coverage, dcg_at_k, f1_at_k, ndcg_at_k, precision_at_k, recall_at_k
from preprocessing.features import FeatureStore, temporal_split
from training.train import train_and_evaluate


def test_precision_recall_f1():
    rec, rel = ["a", "b", "c", "d"], {"a", "c", "e"}
    assert precision_at_k(rec, rel, 4) == 0.5
    assert recall_at_k(rec, rel, 4) == 2 / 3
    assert math.isclose(f1_at_k(rec, rel, 4), 2 * 0.5 * (2 / 3) / (0.5 + 2 / 3))
    assert recall_at_k(rec, set(), 4) == 0.0


def test_map_and_ndcg():
    rec = ["a", "x", "b"]
    rel = {"a", "b"}
    assert math.isclose(average_precision_at_k(rec, rel, 3), (1 + 2 / 3) / 2)
    graded = {"a": 3.0, "b": 2.0, "x": 1.0}
    assert math.isclose(ndcg_at_k(rec, graded, 3), dcg_at_k(rec, graded, 3) / dcg_at_k(["a", "b", "x"], graded, 3))
    assert ndcg_at_k(rec, {}, 3) == 0.0


def test_coverage():
    assert coverage([["a", "b"], ["b", "c"]], 4) == 0.75


def test_temporal_split_is_chronological():
    events = [
        {"user_id": "u1", "product_id": "p1", "type": "view", "created_at": "2026-01-01T00:00:00+00:00"},
        {"user_id": "u1", "product_id": "p2", "type": "purchase", "created_at": "2026-01-02T00:00:00+00:00"},
        {"user_id": "u1", "product_id": "p3", "type": "add_to_cart", "created_at": "2026-01-03T00:00:00+00:00"},
    ]
    train, test, relevant, _ = temporal_split(events, 0.67)
    assert len(train) == 2 and len(test) == 1
    assert relevant["u1"] == {"p3"}


def test_feature_store_and_training_pipeline():
    from datasets.generate_demo_dataset import generate_dataset

    snapshot = generate_dataset(seed=7, n_products=18, n_users=10)
    store = FeatureStore(snapshot["products"], snapshot["interactions"])
    assert len(store.product_ids) == 18
    matrix, users, uidx = store.build_user_item_matrix(snapshot["interactions"])
    assert matrix.shape == (len(users), 18)
    results = train_and_evaluate(snapshot, k=5)
    assert set(results["comparison"]) == {"Content-Based Filtering", "Collaborative Filtering", "Hybrid Recommendation"}
    for metrics in results["comparison"].values():
        for name in ("precision@k", "recall@k", "f1@k", "map@k", "ndcg@k", "coverage", "diversity"):
            assert 0.0 <= metrics[name] <= 1.0
    assert results["rating_prediction"]["value"] is not None
    assert results["rating_prediction"]["value"] >= 0.0


def test_cold_start_and_similar():
    from datasets.generate_demo_dataset import generate_dataset
    from models.recommenders import HybridRecommender
    from preprocessing.features import temporal_split

    snapshot = generate_dataset(seed=11, n_products=20, n_users=12)
    store = FeatureStore(snapshot["products"], snapshot["interactions"])
    train, _, _, _ = temporal_split(snapshot["interactions"])
    matrix, users, uidx = store.build_user_item_matrix(train)
    hybrid = HybridRecommender(store).fit(train, matrix, users, uidx)
    cold = hybrid.recommend(None, limit=5)
    assert cold["cold_start"] is True
    assert len(cold["items"]) == 5
    pers = hybrid.recommend(users[0], limit=5)
    assert pers["cold_start"] is False
    assert len(hybrid.similar_products(store.product_ids[0], 4)) <= 4
