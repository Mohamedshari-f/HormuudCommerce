import { User, Order, Product, Review, Coupon, NewsletterSubscriber, ProductInteraction, Notification } from '../models/index.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ok, paginationResult } from '../utils/response.js';
import { ApiError } from '../utils/ApiError.js';
import { getSettings as loadSettings, updateSettingGroup } from '../services/settings.js';
import { getPaymentConfig } from '../services/payment.js';
import { mlHealth } from '../services/mlClient.js';
import { ORDER_STATUS, ROLES } from '../config/constants.js';
import { escapeRegex } from '../utils/helpers.js';

export const getDashboard = asyncHandler(async (req, res) => {
  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const [
    totalRevenueAgg, totalOrders, totalCustomers, totalProducts, pendingOrders,
    completedOrders, lowStock, monthlySales, topProducts, recentOrders,
    customerStats, reviewStats, coupons, subscribers, interactions, ml,
  ] = await Promise.all([
    Order.aggregate([
      { $match: { status: { $nin: [ORDER_STATUS.CANCELLED, ORDER_STATUS.REFUNDED] } } },
      { $group: { _id: null, revenue: { $sum: '$total' }, avgOrder: { $avg: '$total' } } },
    ]),
    Order.countDocuments(),
    User.countDocuments({ role: ROLES.CUSTOMER }),
    Product.countDocuments(),
    Order.countDocuments({ status: { $in: [ORDER_STATUS.PENDING, ORDER_STATUS.PROCESSING] } }),
    Order.countDocuments({ status: ORDER_STATUS.DELIVERED }),
    Product.find({ isActive: true, $expr: { $lte: ['$stock', '$lowStockThreshold'] } })
      .select('name sku stock lowStockThreshold images').limit(10).lean(),
    Order.aggregate([
      { $match: { status: { $nin: [ORDER_STATUS.CANCELLED, ORDER_STATUS.REFUNDED] } } },
      { $group: {
        _id: { year: { $year: '$createdAt' }, month: { $month: '$createdAt' } },
        revenue: { $sum: '$total' }, orders: { $sum: 1 },
      } },
      { $sort: { '_id.year': 1, '_id.month': 1 } },
    ]),
    Order.aggregate([
      { $match: { status: { $nin: [ORDER_STATUS.CANCELLED, ORDER_STATUS.REFUNDED] } } },
      { $unwind: '$items' },
      { $group: {
        _id: '$items.product',
        units: { $sum: '$items.quantity' },
        revenue: { $sum: '$items.lineTotal' },
        name: { $first: '$items.name' },
        image: { $first: '$items.image' },
      } },
      { $sort: { units: -1 } }, { $limit: 8 },
    ]),
    Order.find().populate('user', 'name email').sort({ createdAt: -1 }).limit(8).lean(),
    User.aggregate([
      { $group: {
        _id: null,
        active: { $sum: { $cond: ['$isActive', 1, 0] } },
        inactive: { $sum: { $cond: ['$isActive', 0, 1] } },
      } },
    ]),
    Review.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    Coupon.countDocuments({ isActive: true }),
    NewsletterSubscriber.countDocuments({ isActive: true }),
    ProductInteraction.aggregate([
      { $match: { createdAt: { $gte: thirtyDaysAgo } } },
      { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } }, count: { $sum: 1 } } },
      { $sort: { _id: 1 } },
    ]),
    mlHealth(),
  ]);

  return ok(res, {
    kpis: {
      totalRevenue: Number((totalRevenueAgg[0]?.revenue || 0).toFixed(2)),
      averageOrderValue: Number((totalRevenueAgg[0]?.avgOrder || 0).toFixed(2)),
      totalOrders,
      totalCustomers,
      totalProducts,
      pendingOrders,
      completedOrders,
      lowStockCount: lowStock.length,
      activeCoupons: coupons,
      newsletterSubscribers: subscribers,
    },
    lowStockProducts: lowStock,
    monthlySales: monthlySales.map((m) => ({
      label: `${String(m._id.month).padStart(2, '0')}/${m._id.year}`,
      revenue: Number(m.revenue.toFixed(2)),
      orders: m.orders,
    })),
    topProducts,
    recentOrders,
    customerStats: customerStats[0] || { active: 0, inactive: 0 },
    reviewStats: Object.fromEntries(reviewStats.map((r) => [r._id, r.count])),
    interactionActivity: interactions,
    mlService: ml,
  });
});

export const getCustomers = asyncHandler(async (req, res) => {
  const { q, status, page = 1, limit = 20 } = req.query;
  const filter = { role: ROLES.CUSTOMER };
  if (status === 'active') filter.isActive = true;
  if (status === 'inactive') filter.isActive = false;
  if (q) filter.$or = [{ name: new RegExp(escapeRegex(q), 'i') }, { email: new RegExp(escapeRegex(q), 'i') }];
  const p = Math.max(1, Number(page) || 1);
  const l = Math.min(100, Number(limit) || 20);
  const [items, total] = await Promise.all([
    User.find(filter).select('-password').sort({ createdAt: -1 }).skip((p - 1) * l).limit(l).lean(),
    User.countDocuments(filter),
  ]);
  const enriched = await Promise.all(items.map(async (u) => {
    const orderStats = await Order.aggregate([
      { $match: { user: u._id } },
      { $group: { _id: null, orders: { $sum: 1 }, spent: { $sum: '$total' }, lastOrder: { $max: '$createdAt' } } },
    ]);
    return { ...u, orders: orderStats[0]?.orders || 0, totalSpent: Number((orderStats[0]?.spent || 0).toFixed(2)), lastOrderAt: orderStats[0]?.lastOrder || null };
  }));
  return ok(res, paginationResult(enriched, total, p, l));
});

export const getCustomerDetail = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) throw new ApiError(404, 'Customer not found');
  const [orders, reviews, interactions] = await Promise.all([
    Order.find({ user: user._id }).sort({ createdAt: -1 }).limit(20).lean(),
    Review.find({ user: user._id }).populate('product', 'name').lean(),
    ProductInteraction.countDocuments({ user: user._id }),
  ]);
  return ok(res, { user, orders, reviews, interactionCount: interactions });
});

export const setCustomerStatus = asyncHandler(async (req, res) => {
  const user = await User.findOne({ _id: req.params.id, role: ROLES.CUSTOMER });
  if (!user) throw new ApiError(404, 'Customer not found');
  user.isActive = Boolean(req.body.isActive);
  await user.save();
  await Notification.create({
    user: user._id,
    type: 'system',
    title: user.isActive ? 'Account reactivated' : 'Account deactivated',
    message: user.isActive ? 'Your account is active again.' : 'Your account has been deactivated by an administrator.',
  });
  return ok(res, user);
});

export const getSettings = asyncHandler(async (req, res) => {
  return ok(res, { settings: await loadSettings(), paymentConfig: getPaymentConfig() });
});

export const updateSettings = asyncHandler(async (req, res) => {
  const { group, value } = req.body;
  if (!['store', 'tax', 'shipping', 'payment', 'email', 'recommender', 'system'].includes(group)) {
    throw new ApiError(422, 'Invalid settings group');
  }
  const updated = await updateSettingGroup(group, value);
  return ok(res, { group, value: updated });
});

export const getAdminProfile = asyncHandler(async (req, res) => ok(res, req.user));
