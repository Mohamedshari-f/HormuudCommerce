import { ProductInteraction, Product } from '../models/index.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ok, paginationResult } from '../utils/response.js';
import { recordInteraction, logRecommendationClick } from '../services/pricing.js';
import { INTERACTION_TYPES } from '../config/constants.js';
import { ApiError } from '../utils/ApiError.js';

export const trackInteraction = asyncHandler(async (req, res) => {
  const { type, productId, query, rating, value, metadata, context } = req.body;
  if (!Object.values(INTERACTION_TYPES).includes(type)) throw new ApiError(422, 'Invalid interaction type');
  const sessionId = req.headers['x-session-id'] || req.body.sessionId || req.ip;
  if (productId && !(await Product.exists({ _id: productId }))) throw new ApiError(404, 'Product not found');
  await recordInteraction({
    user: req.user?._id || null,
    sessionId,
    product: productId || null,
    type,
    query: query || '',
    rating: rating || null,
    value: value || 1,
    metadata: metadata || {},
  });
  if (type === INTERACTION_TYPES.CLICK && productId) {
    await logRecommendationClick({ user: req.user?._id || null, sessionId, product: productId, context });
  }
  return ok(res, { tracked: true });
});

export const getMyInteractions = asyncHandler(async (req, res) => {
  const { page = 1, limit = 30 } = req.query;
  const p = Math.max(1, Number(page) || 1);
  const l = Math.min(100, Number(limit) || 30);
  const [items, total] = await Promise.all([
    ProductInteraction.find({ $or: [{ user: req.user._id }, { sessionId: req.headers['x-session-id'] || '' }] })
      .populate('product', 'name slug images price')
      .sort({ createdAt: -1 }).skip((p - 1) * l).limit(l).lean(),
    ProductInteraction.countDocuments({ $or: [{ user: req.user._id }, { sessionId: req.headers['x-session-id'] || '' }] }),
  ]);
  return ok(res, paginationResult(items, total, p, l));
});

export const getRecentlyViewed = asyncHandler(async (req, res) => {
  const inter = await ProductInteraction.find({
    $or: [{ user: req.user?._id }, { sessionId: req.headers['x-session-id'] || '' }],
    type: INTERACTION_TYPES.VIEW,
    product: { $ne: null },
  }).sort({ createdAt: -1 }).limit(100).lean();
  const seen = new Set();
  const ids = [];
  for (const i of inter) {
    const id = String(i.product);
    if (!seen.has(id)) { seen.add(id); ids.push(id); }
    if (ids.length >= 8) break;
  }
  const products = await Product.find({ _id: { $in: ids }, isActive: true })
    .populate([{ path: 'category', select: 'name slug' }, { path: 'brand', select: 'name slug' }]).lean();
  const byId = new Map(products.map((p) => [String(p._id), p]));
  return ok(res, ids.map((id) => byId.get(id)).filter(Boolean));
});

export const getInteractionStats = asyncHandler(async (req, res) => {
  const [byType, total, uniqueUsers, uniqueProducts] = await Promise.all([
    ProductInteraction.aggregate([{ $group: { _id: '$type', count: { $sum: 1 } } }, { $sort: { count: -1 } }]),
    ProductInteraction.countDocuments(),
    ProductInteraction.distinct('user').then((x) => x.filter(Boolean).length),
    ProductInteraction.distinct('product').then((x) => x.filter(Boolean).length),
  ]);
  return ok(res, { byType, total, uniqueUsers, uniqueProducts });
});
