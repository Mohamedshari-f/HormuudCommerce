# Aurora Commerce — System & Academic Documentation

**Project:** AI-Powered E-Commerce Platform with Machine Learning-Based Product Recommendations

## 1. System Architecture

Aurora Commerce uses a three-tier architecture with a dedicated Python Machine Learning microservice:

```mermaid
flowchart LR
  U["Customer / Admin Browser"] --> FE["Frontend (React 19 + Vite + Tailwind)"]
  FE -->|REST API + JWT| BE["Backend API (Node.js + Express)"]
  BE --> DB[("MongoDB (Mongoose ODM)")]
  BE -->|"HTTP + X-Internal-Api-Key"| ML["ML Service (FastAPI + Scikit-learn)"]
  ML --> ART[("Model Artifacts (model.pkl & evaluation_results.json)")]
```

- **Frontend (`frontend/`):** React, Vite, Tailwind CSS, React Router, Axios, Framer Motion, Recharts.
- **Backend (`backend/`):** Node.js, Express, JWT Authentication, Bcrypt, Multer uploads, Stripe/Sandbox payment mode, Nodemailer (sandbox logger in dev).
- **Database:** MongoDB via Mongoose ODM (`backend/src/models/`).
- **ML Service (`ml-service/`):** Python, FastAPI, Scikit-learn, Pandas, NumPy.

## 2. Database Architecture

Core Mongoose models located in `backend/src/models/`:

- **Identity & Access:** `User`, `Address`, `Notification`
- **Catalog:** `Product`, `Category`, `Brand`, `Review`
- **Commerce:** `Cart`, `Wishlist`, `Order`, `Payment`, `Coupon`, `Marketing`
- **AI & Tracking:** `ProductInteraction`, `Recommendation`, `SystemSettings`

```mermaid
erDiagram
  USER ||--o{ ADDRESS : has
  USER ||--o{ ORDER : places
  USER ||--o{ REVIEW : writes
  USER ||--o{ PRODUCT_INTERACTION : generates
  USER ||--o| CART : owns
  USER ||--o| WISHLIST : owns
  PRODUCT }o--|| CATEGORY : belongs_to
  PRODUCT }o--|| BRAND : belongs_to
  PRODUCT ||--o{ REVIEW : receives
  PRODUCT ||--o{ PRODUCT_INTERACTION : tracked_in
  ORDER ||--o| PAYMENT : settled_by
```

## 3. Recommendation Flow (Sequence Diagram)

```mermaid
sequenceDiagram
  actor User
  participant React as Frontend (React)
  participant Express as Backend (Express)
  participant Mongo as MongoDB
  participant ML as ML Service (FastAPI)

  User->>React: Open Homepage / Product Detail
  React->>Express: GET /api/recommendations/personalized
  Express->>Mongo: Load recent user/session interactions
  Express->>ML: POST /api/v1/recommendations/personalized
  alt ML service available
    ML-->>Express: Ranked product IDs + strategy + scores
  else ML service offline
    Express->>Express: backendContentFallback()
  end
  Express->>Mongo: Hydrate product details & log Recommendation event
  Express-->>React: JSON recommendations
  React-->>User: Render personalized product cards
```

## 4. Machine Learning Methodology

Implemented in `ml-service/`:

1. **Content-Based Filtering:**
   - Vectorizer: `TfidfVectorizer` (1–2 grams, `sublinear_tf=True`, English stopwords).
   - Similarity: Cosine similarity.
   - User profile: Weight-normalized TF-IDF centroid of interacted products.
2. **Collaborative Filtering:**
   - Method: User-kNN + Item-kNN + `TruncatedSVD` latent factors (`neighbors=20`, `svd_components=20`).
   - Similarity: Cosine similarity on the implicit confidence matrix.
3. **Hybrid Recommendation System:**
   - Fusion: Weighted linear score fusion with sparsity-adaptive content weight (`content_weight=0.4`, `collaborative_weight=0.6`).
   - Cold-start handling: Popularity + 30-day trend + rating + category diversity.
4. **Rating Prediction Baseline:**
   - Regularized biased baseline + `TruncatedSVD` on rating residuals (`lambda=5`).

## 5. Experimental Evaluation Results

Source: `ml-service/artifacts/evaluation_results.json` (Experiment ID: `exp-20261227092310`, trained `2026-12-27T09:23:10.665552+00:00`).

- **Dataset:** `synthetic-benchmark` (`demo_data: true`) — 18 products, 10 users, 89 total interactions (67 train, 22 test), 16 explicit ratings.
- **Protocol:** Chronological per-user 80/20 split (earliest 80% train, latest 20% held-out test), evaluated at **K = 5**.
- **Relevance Definition:** Held-out positive interaction (`purchase`, `add_to_cart`, `wishlist`, or `rating >= 4`).
- **Graded Relevance (NDCG):** Log-scaled interaction confidence weight mapped to `[1, 5]`.

| Model | Precision@5 | Recall@5 | F1@5 | MAP@5 | NDCG@5 | Coverage | Diversity | Eval Users |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| **Content-Based Filtering** | 0.1200 | 0.6000 | 0.2000 | 0.2067 | 0.3036 | 0.8889 | 0.8815 | 5 |
| Collaborative Filtering | 0.0400 | 0.2000 | 0.0667 | 0.2000 | 0.2000 | 0.5556 | 0.9202 | 5 |
| Hybrid Recommendation | 0.0400 | 0.2000 | 0.0667 | 0.1000 | 0.1262 | 0.7222 | 0.8935 | 5 |

- **Rating Prediction RMSE:** `0.3839`
- **Best Model on Current Snapshot:** Content-Based Filtering

## 6. Research Limitations

1. **Small Synthetic Dataset:** The recorded evaluation uses a synthetic benchmark (18 products, 10 users, 5 evaluated users with held-out positives). On such a sparse matrix, Content-Based Filtering outperforms Collaborative Filtering and Hybrid fusion because collaborative neighborhood overlap is very limited.
2. **Offline vs. Online Metrics:** Offline ranking metrics (Precision@K, Recall@K, NDCG@K) do not capture real-world click-through rate (CTR), conversion lift, or user satisfaction over time.
3. **Cold-Start Sensitivity:** New users without interaction history rely on popularity/trend/diversity heuristics until sufficient interaction data is collected.
