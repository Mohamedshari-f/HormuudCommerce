"""Exports product catalog and user interactions from MongoDB into the ML snapshot format."""

import argparse
import json
import os
from datetime import datetime, timezone
from pathlib import Path

from pymongo import MongoClient


def export_snapshot(uri: str, db_name: str, output: Path) -> dict:
    client = MongoClient(uri, serverSelectionTimeoutMS=8000)
    db = client[db_name]
    categories = {str(c["_id"]): c.get("name", "") for c in db.categories.find()}
    brands = {str(b["_id"]): b.get("name", "") for b in db.brands.find()}

    products = []
    for p in db.products.find():
        attributes = p.get("attributes") or {}
        if not isinstance(attributes, dict):
            attributes = {}
        products.append({
            "product_id": str(p["_id"]),
            "name": p.get("name", ""),
            "description": p.get("description", ""),
            "short_description": p.get("shortDescription", ""),
            "category": str(p.get("category") or ""),
            "category_name": categories.get(str(p.get("category") or ""), ""),
            "brand": str(p.get("brand") or ""),
            "brand_name": brands.get(str(p.get("brand") or ""), ""),
            "price": float(p.get("price") or 0),
            "tags": [str(t).lower() for t in (p.get("tags") or [])],
            "attributes": {str(k): str(v) for k, v in attributes.items()},
            "stock": int(p.get("stock") or 0),
            "rating_average": float(p.get("ratingAverage") or 0),
            "sold_count": int(p.get("soldCount") or 0),
            "is_active": bool(p.get("isActive", True)),
            "is_new_arrival": bool(p.get("isNewArrival", False)),
            "created_at": p.get("createdAt", datetime.now(timezone.utc)).isoformat(),
        })

    interactions = []
    for i in db.productinteractions.find():
        if not i.get("product"):
            continue
        interactions.append({
            "user_id": str(i["user"]) if i.get("user") else f"session:{i.get('sessionId', 'anon')}",
            "product_id": str(i["product"]),
            "type": i.get("type", "view"),
            "weight": float(i.get("weight") or 1),
            "rating": i.get("rating"),
            "query": i.get("query", ""),
            "created_at": i.get("createdAt", datetime.now(timezone.utc)).isoformat(),
        })

    snapshot = {
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "source": f"mongodb://{db_name}",
        "demo_data": True,
        "products": products,
        "interactions": interactions,
    }
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(json.dumps(snapshot, indent=2), encoding="utf-8")
    client.close()
    return snapshot


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--uri", default=os.getenv("MONGODB_URI", "mongodb://127.0.0.1:27017/aurora_commerce"))
    parser.add_argument("--db", default="aurora_commerce")
    parser.add_argument("--output", default="datasets/latest_snapshot.json")
    args = parser.parse_args()
    snap = export_snapshot(args.uri, args.db, Path(args.output))
    print(f"Exported {len(snap['products'])} products and {len(snap['interactions'])} interactions to {args.output}")
