"""Deterministic synthetic benchmark dataset generator for reproducible ML experiments.

This data is explicitly synthetic (demo/research benchmark only) and is NOT presented as
real customer data. Use export_from_mongodb.py to train on the platform's seeded database.
"""

import argparse
import json
import random
from datetime import datetime, timedelta, timezone
from pathlib import Path

CATEGORIES = {
    "audio-headphones": ("Audio & Headphones", ["wireless", "anc", "over-ear", "studio", "bluetooth", "speaker", "earbuds"]),
    "wearable-tech": ("Wearable Tech", ["smartwatch", "gps", "heart-rate", "fitness", "sleep", "tracker"]),
    "smart-home": ("Smart Home", ["smart", "lighting", "thermostat", "security", "energy", "home", "automation"]),
    "computing": ("Computing", ["laptop", "keyboard", "mouse", "monitor", "usb-c", "work", "desk"]),
    "home-living": ("Home & Living", ["chair", "lamp", "linen", "sofa", "furniture", "ceramic", "bedding"]),
    "fitness-outdoors": ("Fitness & Outdoors", ["running", "yoga", "strength", "outdoor", "shoes", "training", "backpack"]),
}
BRANDS = ["Sonora", "Auralis", "Veltro", "Norden", "Kestrel", "Luma", "Arcform", "Terra", "PulseLab", "Halcyon"]
INTERACTION_TYPES = ["view", "click", "wishlist", "add_to_cart", "purchase", "rating"]
WEIGHTS = {"view": 1.0, "click": 1.5, "wishlist": 3.0, "add_to_cart": 4.0, "purchase": 6.0, "rating": 3.0}


def generate_dataset(seed: int = 42, n_products: int = 60, n_users: int = 40, days: int = 120) -> dict:
    rng = random.Random(seed)
    now = datetime.now(timezone.utc)
    cat_keys = list(CATEGORIES.keys())
    products = []
    for idx in range(n_products):
        cat_key = cat_keys[idx % len(cat_keys)]
        cat_name, keywords = CATEGORIES[cat_key]
        brand = BRANDS[(idx + rng.randint(0, 3)) % len(BRANDS)]
        tags = rng.sample(keywords, k=3)
        name = f"{brand} {cat_name.split(' ')[0]} Series {100 + idx} {tags[0].title()} Edition"
        products.append({
            "product_id": f"P{idx:04d}",
            "name": name,
            "description": f"{brand} engineered {tags[0]} {tags[1]} product in the {cat_name} category. "
                           f"Designed for {tags[2]} use with durable materials and a refined finish.",
            "short_description": f"Premium {tags[0]} {tags[1]} design by {brand}.",
            "category": cat_key,
            "category_name": cat_name,
            "brand": brand,
            "brand_name": brand,
            "price": round(rng.uniform(35, 650), 2),
            "tags": tags,
            "attributes": {"Feature": tags[0].title(), "UseCase": tags[2].title()},
            "stock": rng.randint(5, 120),
            "rating_average": round(rng.uniform(3.8, 4.9), 1),
            "sold_count": rng.randint(10, 500),
            "is_active": True,
            "is_new_arrival": idx % 9 == 0,
            "created_at": (now - timedelta(days=rng.randint(30, days))).isoformat(),
        })

    interactions = []
    for u in range(n_users):
        preferred = rng.sample(cat_keys, k=2)
        preferred_brands = rng.sample(BRANDS, k=3)
        user_id = f"U{u:04d}"
        for p in products:
            in_cat = p["category"] in preferred
            in_brand = p["brand"] in preferred_brands
            prob = 0.62 if in_cat else 0.06
            if in_brand:
                prob = min(0.95, prob + 0.18)
            if rng.random() < prob:
                n_events = rng.randint(1, 3) if in_cat else 1
                day = rng.randint(0, days - 1)
                for e in range(n_events):
                    t = rng.choices(
                        INTERACTION_TYPES,
                        weights=[35, 20, 8, 12, 10, 15] if in_cat else [75, 20, 2, 1, 1, 1],
                    )[0]
                    rating = rng.randint(4, 5) if (in_cat and t == "rating") else (rng.randint(2, 4) if t == "rating" else None)
                    weight = WEIGHTS[t] * (rating / 5 if rating else 1.0)
                    ts = now - timedelta(days=max(0, day - e), hours=rng.randint(0, 23))
                    interactions.append({
                        "user_id": user_id,
                        "product_id": p["product_id"],
                        "type": t,
                        "weight": round(weight, 3),
                        "rating": rating,
                        "query": "",
                        "created_at": ts.isoformat(),
                    })
    interactions.sort(key=lambda x: x["created_at"])
    return {
        "generated_at": now.isoformat(),
        "source": "synthetic-benchmark",
        "demo_data": True,
        "seed": seed,
        "products": products,
        "interactions": interactions,
    }


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--seed", type=int, default=42)
    ap.add_argument("--products", type=int, default=60)
    ap.add_argument("--users", type=int, default=40)
    ap.add_argument("--output", default="datasets/synthetic_benchmark.json")
    args = ap.parse_args()
    data = generate_dataset(args.seed, args.products, args.users)
    Path(args.output).write_text(json.dumps(data, indent=2), encoding="utf-8")
    print(f"Generated synthetic dataset: {len(data['products'])} products, {len(data['interactions'])} interactions, {args.users} users")
