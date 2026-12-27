import { Product, ProductInteraction, Recommendation, Order, User, Category, Brand } from '../models/index.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ApiError } from '../utils/ApiError.js';
import { ok } from '../utils/response.js';
import { mlRequest } from '../services/mlClient.js';
import { INTERACTION_TYPES, INTERACTION_WEIGHTS } from '../config/constants.js';

const POPULATE = [
  { path: 'category', select: 'name slug icon' },
  { path: 'brand', select: 'name slug' },
];

async function hydrate(items, source, strategy, { user, sessionId, context, coldStart = false, algorithm = 'hybrid-v1' } = {}) {
  const ids = items.map((i) => i.product_id || i.productId || i.product);
  const products = await Product.find({ _id: { $in: ids }, isActive: true }).populate(POPULATE).lean();
  const byId = new Map(products.map((p) => [String(p._id), p]));
  const hydrated = items
    .map((i) => {
      const product = byId.get(String(i.product_id || i.productId || i.product));
      return product ? { product, score: Number(i.score || 0), method: i.method || strategy } : null;
    })
    .filter(Boolean);
  if (hydrated.length && (user || sessionId)) {
    await Recommendation.create({
      user: user?._id || null,
      sessionId: sessionId || '',
      strategy,
      algorithm,
      source,
      context: context || 'api',
      items: hydrated.map((h) => ({ product: h.product._id, score: h.score, method: h.method })),
      coldStart,
    });
  }
  return hydrated;
}

function tokenize(text) {
  return String(text || '').toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter((w) => w.length > 2);
}

async function backendContentFallback({ user, sessionId, productId, limit, strategy }) {
  const [products, interactions] = await Promise.all([
    Product.find({ isActive: true }).populate(POPULATE).lean(),
    (user || sessionId)
      ? ProductInteraction.find({
        $or: [...(user ? [{ user: user._id }] : []), ...(sessionId ? [{ sessionId }] : [])],
        product: { $ne: null },
      }).limit(500).lean()
      : [],
  ]);
  const docText = new Map(products.map((p) => [String(p._id), [
    p.name, p.shortDescription, p.description, p.category?.name, p.brand?.name,
    ...(p.tags || []), ...Object.values(p.attributes || {}),
  ].join(' ')]));
  const vectors = new Map([...docText.entries()].map(([id, text]) => {
    const counts = new Map();
    for (const t of tokenize(text)) counts.set(t, (counts.get(t) || 0) + 1);
    return [id, counts];
  }));
  const cosine = (a, b) => {
    let dot = 0, na = 0, nb = 0;
    for (const [k, v] of a) { na += v * v; if (b.has(k)) dot += v * b.get(k); }
    for (const v of b.values()) nb += v * v;
    return na && nb ? dot / Math.sqrt(na * nb) : 0;
  };
  const scores = new Map();
  for (const p of products) {
    const id = String(p._id);
    if (productId && id === String(productId)) continue;
    let score = 0;
    if (productId && vectors.has(String(productId))) {
      score = cosine(vectors.get(String(productId)), vectors.get(id));
    } else if (interactions.length) {
      for (const inter of interactions) {
        const pid = String(inter.product);
        if (vectors.has(pid)) score += cosine(vectors.get(pid), vectors.get(id)) * (inter.weight || 1);
      }
      score /= interactions.length;
    } else {
      score = (p.ratingAverage || 3) * 0.1 + Math.log1p(p.soldCount || 0) * 0.05 + (p.isFeatured ? 0.15 : 0);
    }
    scores.set(id, score);
  }
  return [...scores.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([product_id, score]) => ({ product_id, score: Number(score.toFixed(4)), method: `backend-content-fallback:${strategy}` }));
}

async function callMl(path, body) {
  try {
    const data = await mlRequest(path, body ? { method: 'post', data: body } : {});
    return { data, source: 'ml-service' };
  } catch (err) {
    console.warn('[ML] Service unavailable, using computed content fallback:', err.message);
    return { data: null, source: 'backend-fallback' };
  }
}

export const getPersonalized = asyncHandler(async (req, res) => {
  const limit = Math.min(24, Math.max(1, Number(req.query.limit) || 8));
  const context = String(req.query.context || 'homepage');
  const sessionId = req.headers['x-session-id'] || '';
  const user = req.user || null;
  const { data, source } = await callMl('/api/v1/recommendations/personalized', {
    user_id: user?._id?.toString() || null,
    session_id: sessionId,
    limit,
    context,
  });
  const raw = data?.items || await backendContentFallback({ user, sessionId, limit, strategy: 'hybrid' });
  const items = await hydrate(raw, source, data?.strategy || 'hybrid', {
    user, sessionId, context, coldStart: Boolean(data?.cold_start),
    algorithm: data?.algorithm || 'backend-content-v1',
  });
  return ok(res, {
    items,
    strategy: data?.strategy || 'hybrid',
    algorithm: data?.algorithm || 'backend-content-v1',
    coldStart: Boolean(data?.cold_start),
    source,
    degraded: source === 'backend-fallback',
    explanation: data?.explanation || 'Computed from product content similarity and observed interactions',
  });
});

export const getSimilar = asyncHandler(async (req, res) => {
  const limit = Math.min(20, Math.max(1, Number(req.query.limit) || 6));
  const { data, source } = await callMl('/api/v1/recommendations/similar', {
    product_id: req.params.id, limit,
  });
  const raw = data?.items || await backendContentFallback({ productId: req.params.id, limit, strategy: 'content' });
  const items = await hydrate(raw, source, 'content', { algorithm: data?.algorithm || 'tfidf-cosine-fallback' });
  return ok(res, { items, source, degraded: source === 'backend-fallback' });
});

export const getTrending = asyncHandler(async (req, res) => {
  const limit = Math.min(24, Math.max(1, Number(req.query.limit) || 8));
  const { data, source } = await callMl(`/api/v1/recommendations/trending?limit=${limit}`);
  let raw = data?.items;
  if (!raw) {
    const since = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000);
    const agg = await ProductInteraction.aggregate([
      { $match: { createdAt: { $gte: since }, product: { $ne: null } } },
      { $group: { _id: '$product', score: { $sum: '$weight' } } },
      { $sort: { score: -1 } }, { $limit: limit },
      { $project: { product_id: '$_id', score: 1 } },
    ]);
    raw = agg;
  }
  const items = await hydrate(raw, source, 'trending', { algorithm: data?.algorithm || 'recent-interaction-velocity' });
  return ok(res, { items, source, degraded: source === 'backend-fallback' });
});

export const getPopular = asyncHandler(async (req, res) => {
  const limit = Math.min(24, Math.max(1, Number(req.query.limit) || 8));
  const { data, source } = await callMl(`/api/v1/recommendations/popular?limit=${limit}`);
  const raw = data?.items || (await Product.find({ isActive: true }).sort({ soldCount: -1, ratingAverage: -1 }).limit(limit).lean())
    .map((p, idx) => ({ product_id: String(p._id), score: p.soldCount + idx * 0.001 }));
  const items = await hydrate(raw, source, 'popular', { algorithm: data?.algorithm || 'popularity-ranking' });
  return ok(res, { items, source, degraded: source === 'backend-fallback' });
});

export const getColdStart = asyncHandler(async (req, res) => {
  const limit = Math.min(24, Math.max(1, Number(req.query.limit) || 8));
  const { data, source } = await callMl(`/api/v1/recommendations/cold-start?limit=${limit}`);
  const raw = data?.items || (await Product.find({ isActive: true }).sort({ ratingAverage: -1, soldCount: -1 }).limit(limit).lean())
    .map((p) => ({ product_id: String(p._id), score: p.ratingAverage }));
  const items = await hydrate(raw, source, 'new-user', { coldStart: true, algorithm: data?.algorithm || 'popularity-diversity-fallback' });
  return ok(res, { items, coldStart: true, source, degraded: source === 'backend-fallback' });
});

export const logRecommendationEvent = asyncHandler(async (req, res) => {
  const { recommendationId, productId, event } = req.body;
  if (!['click', 'conversion'].includes(event)) throw new ApiError(422, 'Invalid event');
  const update = event === 'click' ? { $addToSet: { clickedProducts: productId } } : { $addToSet: { convertedProducts: productId } };
  await Recommendation.updateOne({ _id: recommendationId }, update);
  return ok(res, { logged: true });
});

export const getMyRecommendationHistory = asyncHandler(async (req, res) => {
  const docs = await Recommendation.find({ user: req.user._id })
    .populate({ path: 'items.product', select: 'name slug images price' })
    .sort({ generatedAt: -1 }).limit(30).lean();
  return ok(res, docs);
});

export async function buildSnapshot() {
  const [products, interactions, categories, brands] = await Promise.all([
    Product.find().lean(),
    ProductInteraction.find().lean(),
    Category.find().lean(),
    Brand.find().lean(),
  ]);
  const catMap = new Map(categories.map((c) => [String(c._id), c.name]));
  const brandMap = new Map(brands.map((b) => [String(b._id), b.name]));
  return {
    generated_at: new Date().toISOString(),
    demo_data: true,
    products: products.map((p) => ({
      product_id: String(p._id),
      name: p.name,
      description: p.description,
      short_description: p.shortDescription,
      category: String(p.category),
      category_name: catMap.get(String(p.category)) || '',
      brand: String(p.brand),
      brand_name: brandMap.get(String(p.brand)) || '',
      price: p.price,
      tags: p.tags || [],
      attributes: p.attributes instanceof Map ? Object.fromEntries(p.attributes) : (p.attributes || {}),
      stock: p.stock,
      rating_average: p.ratingAverage,
      sold_count: p.soldCount,
      is_active: p.isActive,
      is_new_arrival: p.isNewArrival,
      created_at: p.createdAt,
    })),
    interactions: interactions.map((i) => ({
      user_id: i.user ? String(i.user) : `session:${i.sessionId}`,
      product_id: i.product ? String(i.product) : null,
      type: i.type,
      weight: i.weight,
      rating: i.rating,
      query: i.query || '',
      created_at: i.createdAt,
    })),
  };
}

export const trainModel = asyncHandler(async (req, res) => {
  const snapshot = await buildSnapshot();
  const data = await mlRequest('/api/v1/admin/train', {
    method: 'post',
    data: { snapshot, config: req.body.config || undefined },
  });
  return ok(res, data);
});

export const getMlEvaluation = asyncHandler(async (req, res) => {
  try {
    const data = await mlRequest('/api/v1/analytics/evaluation');
    return ok(res, data);
  } catch (err) {
    return ok(res, { available: false, error: err.message });
  }
});

export const updateMlConfig = asyncHandler(async (req, res) => {
  const data = await mlRequest('/api/v1/admin/config', { method: 'put', data: req.body });
  return ok(res, data);
});

export const getRecommendationAnalytics = asyncHandler(async (req, res) => {
  const [strategyStats, topRecommended, recent, daily, totalInteractions, interactionByType] = await Promise.all([
    Recommendation.aggregate([
      { $group: {
        _id: '$strategy',
        impressions: { $sum: '$impressions' },
        clicks: { $sum: { $size: { $ifNull: ['$clickedProducts', []] } } },
        conversions: { $sum: { $size: { $ifNull: ['$convertedProducts', []] } } },
        coldStartRequests: { $sum: { $cond: ['$coldStart', 1, 0] } },
      } },
    ]),
    Recommendation.aggregate([
      { $unwind: '$items' },
      { $group: { _id: '$items.product', impressions: { $sum: 1 }, avgScore: { $avg: '$items.score' } } },
      { $sort: { impressions: -1 } }, { $limit: 10 },
      { $lookup: { from: 'products', localField: '_id', foreignField: '_id', as: 'product' } },
      { $unwind: '$product' },
      { $project: { name: '$product.name', slug: '$product.slug', image: '$product.images.0', impressions: 1, avgScore: 1 } },
    ]),
    Recommendation.find().sort({ generatedAt: -1 }).limit(10).lean(),
    Recommendation.aggregate([
      { $group: {
        _id: { $dateToString: { format: '%Y-%m-%d', date: '$generatedAt' } },
        requests: { $sum: 1 },
        clicks: { $sum: { $size: { $ifNull: ['$clickedProducts', []] } } },
      } },
      { $sort: { _id: 1 } }, { $limit: 30 },
    ]),
    ProductInteraction.countDocuments(),
    ProductInteraction.aggregate([{ $group: { _id: '$type', count: { $sum: 1 } } }]),
  ]);
  const totalImpressions = strategyStats.reduce((s, x) => s + x.impressions, 0);
  const totalClicks = strategyStats.reduce((s, x) => s + x.clicks, 0);
  const totalConversions = strategyStats.reduce((s, x) => s + x.conversions, 0);
  return ok(res, {
    summary: {
      totalRequests: totalImpressions,
      totalClicks,
      totalConversions,
      ctr: totalImpressions ? Number((totalClicks / totalImpressions).toFixed(4)) : 0,
      conversionRate: totalImpressions ? Number((totalConversions / totalImpressions).toFixed(4)) : 0,
      totalInteractions,
    },
    strategyStats,
    topRecommended,
    daily,
    interactionByType,
    recent,
  });
});
