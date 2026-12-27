import { Coupon, Banner, NewsletterSubscriber, Order } from '../models/index.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ApiError } from '../utils/ApiError.js';
import { ok } from '../utils/response.js';
import { validateCoupon } from '../services/pricing.js';

export async function getActiveBannersData() {
  return Banner.find({ isActive: true }).sort({ sortOrder: 1, createdAt: -1 }).lean();
}

export const validateCouponEndpoint = asyncHandler(async (req, res) => {
  const { code, subtotal } = req.body;
  const { coupon, discount } = await validateCoupon(code, Number(subtotal) || 0, req.user?._id || null);
  return ok(res, { code: coupon.code, description: coupon.description, discount, type: coupon.type, value: coupon.value });
});

export const getCoupons = asyncHandler(async (req, res) => ok(res, await Coupon.find().sort({ createdAt: -1 }).lean()));
export const createCoupon = asyncHandler(async (req, res) => ok(res, await Coupon.create(req.body), 201));
export const updateCoupon = asyncHandler(async (req, res) => {
  const coupon = await Coupon.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
  if (!coupon) throw new ApiError(404, 'Coupon not found');
  return ok(res, coupon);
});
export const deleteCoupon = asyncHandler(async (req, res) => {
  const coupon = await Coupon.findByIdAndDelete(req.params.id);
  if (!coupon) throw new ApiError(404, 'Coupon not found');
  return ok(res, { deleted: true });
});

export const getBanners = asyncHandler(async (req, res) => ok(res, await Banner.find().sort({ sortOrder: 1 }).lean()));
export const createBanner = asyncHandler(async (req, res) => ok(res, await Banner.create(req.body), 201));
export const updateBanner = asyncHandler(async (req, res) => {
  const banner = await Banner.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
  if (!banner) throw new ApiError(404, 'Banner not found');
  return ok(res, banner);
});
export const deleteBanner = asyncHandler(async (req, res) => {
  const banner = await Banner.findByIdAndDelete(req.params.id);
  if (!banner) throw new ApiError(404, 'Banner not found');
  return ok(res, { deleted: true });
});

export const subscribeNewsletter = asyncHandler(async (req, res) => {
  const { email, source = 'footer' } = req.body;
  const subscriber = await NewsletterSubscriber.findOneAndUpdate(
    { email: String(email).toLowerCase().trim() },
    { email: String(email).toLowerCase().trim(), source, isActive: true },
    { upsert: true, new: true, runValidators: true }
  );
  return ok(res, { subscribed: true, email: subscriber.email }, 201);
});

export const getNewsletterSubscribers = asyncHandler(async (req, res) =>
  ok(res, await NewsletterSubscriber.find().sort({ createdAt: -1 }).lean())
);

export const deleteSubscriber = asyncHandler(async (req, res) => {
  await NewsletterSubscriber.findByIdAndDelete(req.params.id);
  return ok(res, { deleted: true });
});

export const getMarketingStats = asyncHandler(async (req, res) => {
  const [coupons, banners, subscribers, couponOrders] = await Promise.all([
    Coupon.countDocuments(),
    Banner.countDocuments({ isActive: true }),
    NewsletterSubscriber.countDocuments({ isActive: true }),
    Order.aggregate([
      { $match: { couponCode: { $ne: '' }, status: { $nin: ['cancelled', 'refunded'] } } },
      { $group: { _id: '$couponCode', orders: { $sum: 1 }, revenue: { $sum: '$total' }, discount: { $sum: '$discountAmount' } } },
      { $sort: { orders: -1 } },
    ]),
  ]);
  return ok(res, { coupons, banners, subscribers, couponPerformance: couponOrders });
});
