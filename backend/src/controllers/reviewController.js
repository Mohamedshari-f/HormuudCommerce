import { Review, Product, Order, User } from '../models/index.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ApiError } from '../utils/ApiError.js';
import { ok, paginationResult } from '../utils/response.js';
import { REVIEW_STATUS, ORDER_STATUS, INTERACTION_TYPES } from '../config/constants.js';
import { recordInteraction, logRecommendationClick } from '../services/pricing.js';

export async function getProductReviewsData(productId) {
  const reviews = await Review.find({ product: productId, status: REVIEW_STATUS.APPROVED })
    .populate('user', 'name avatar')
    .sort({ createdAt: -1 })
    .limit(20)
    .lean();
  const distribution = [5, 4, 3, 2, 1].map((star) => ({
    star,
    count: reviews.filter((r) => r.rating === star).length,
  }));
  return { items: reviews, distribution };
}

export const getProductReviews = asyncHandler(async (req, res) => {
  return ok(res, await getProductReviewsData(req.params.productId));
});

export const createReview = asyncHandler(async (req, res) => {
  const { productId, rating, title, comment } = req.body;
  const product = await Product.findOne({ _id: productId, isActive: true });
  if (!product) throw new ApiError(404, 'Product not found');
  if (await Review.exists({ product: productId, user: req.user._id })) {
    throw new ApiError(409, 'You have already reviewed this product');
  }
  const order = await Order.findOne({
    user: req.user._id,
    'items.product': productId,
    status: { $nin: [ORDER_STATUS.CANCELLED, ORDER_STATUS.REFUNDED] },
  });
  const review = await Review.create({
    product: productId,
    user: req.user._id,
    order: order?._id || null,
    rating,
    title,
    comment,
    status: REVIEW_STATUS.APPROVED,
    verifiedPurchase: Boolean(order),
  });
  const stats = await Review.aggregate([
    { $match: { product: product._id, status: REVIEW_STATUS.APPROVED } },
    { $group: { _id: '$product', avg: { $avg: '$rating' }, count: { $sum: 1 } } },
  ]);
  await Product.updateOne(
    { _id: product._id },
    {
      ratingAverage: stats[0] ? Math.round(stats[0].avg * 10) / 10 : 0,
      reviewCount: stats[0]?.count || 0,
    }
  );
  await recordInteraction({
    user: req.user._id,
    product: product._id,
    type: INTERACTION_TYPES.RATING,
    rating,
    metadata: { hasReview: true },
  });
  await logRecommendationClick({ user: req.user._id, product: product._id, context: 'rating' });
  return ok(res, review, 201);
});

export const getMyReviews = asyncHandler(async (req, res) => {
  const reviews = await Review.find({ user: req.user._id }).populate('product', 'name slug images').sort({ createdAt: -1 }).lean();
  return ok(res, reviews);
});

export const deleteMyReview = asyncHandler(async (req, res) => {
  const review = await Review.findOneAndDelete({ _id: req.params.id, user: req.user._id });
  if (!review) throw new ApiError(404, 'Review not found');
  return ok(res, { deleted: true });
});

export const getAdminReviews = asyncHandler(async (req, res) => {
  const { status, q, page = 1, limit = 20 } = req.query;
  const filter = {};
  if (status) filter.status = status;
  if (q) {
    const rx = new RegExp(q, 'i');
    const users = await User.find({ $or: [{ name: rx }, { email: rx }] }).select('_id');
    filter.$or = [{ title: rx }, { comment: rx }, { user: { $in: users.map((u) => u._id) } }];
  }
  const p = Math.max(1, Number(page) || 1);
  const l = Math.min(100, Number(limit) || 20);
  const [items, total] = await Promise.all([
    Review.find(filter).populate('user', 'name email').populate('product', 'name slug').sort({ createdAt: -1 }).skip((p - 1) * l).limit(l).lean(),
    Review.countDocuments(filter),
  ]);
  return ok(res, paginationResult(items, total, p, l));
});

export const moderateReview = asyncHandler(async (req, res) => {
  const { status, moderatorNote = '' } = req.body;
  if (!Object.values(REVIEW_STATUS).includes(status)) throw new ApiError(422, 'Invalid review status');
  const review = await Review.findByIdAndUpdate(
    req.params.id,
    { status, moderatorNote },
    { new: true, runValidators: true }
  );
  if (!review) throw new ApiError(404, 'Review not found');
  const stats = await Review.aggregate([
    { $match: { product: review.product, status: REVIEW_STATUS.APPROVED } },
    { $group: { _id: '$product', avg: { $avg: '$rating' }, count: { $sum: 1 } } },
  ]);
  await Product.updateOne(
    { _id: review.product },
    { ratingAverage: stats[0] ? Math.round(stats[0].avg * 10) / 10 : 0, reviewCount: stats[0]?.count || 0 }
  );
  return ok(res, review);
});

export const deleteReview = asyncHandler(async (req, res) => {
  const review = await Review.findByIdAndDelete(req.params.id);
  if (!review) throw new ApiError(404, 'Review not found');
  return ok(res, { deleted: true });
});
