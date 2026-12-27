import { Cart, Product, Coupon, Recommendation } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { roundMoney } from '../utils/helpers.js';
import { getSettings } from '../services/settings.js';
import { INTERACTION_TYPES } from '../config/constants.js';

export async function getOrCreateCart(req) {
  const query = req.user ? { user: req.user._id } : { guestId: req.headers['x-session-id'] || req.ip };
  let cart = await Cart.findOne(query);
  if (!cart) {
    cart = await Cart.create({ ...query, items: [] });
  }
  return cart;
}

export async function validateCoupon(code, subtotal, userId) {
  const coupon = await Coupon.findOne({ code: String(code || '').trim().toUpperCase(), isActive: true });
  if (!coupon) throw new ApiError(404, 'Coupon not found or inactive');
  if (coupon.expiresAt && coupon.expiresAt < new Date()) throw new ApiError(400, 'Coupon has expired');
  if (subtotal < coupon.minOrderAmount) {
    throw new ApiError(400, `Minimum order of ${coupon.minOrderAmount.toFixed(2)} required for this coupon`);
  }
  if (coupon.usageLimit > 0 && coupon.usedCount >= coupon.usageLimit) {
    throw new ApiError(400, 'Coupon usage limit reached');
  }
  if (userId && coupon.perUserLimit > 1) {
    const { Order } = await import('../models/index.js');
    const used = await Order.countDocuments({ user: userId, couponCode: coupon.code, status: { $ne: 'cancelled' } });
    if (used >= coupon.perUserLimit) throw new ApiError(400, 'You have already used this coupon');
  }
  let discount = coupon.type === 'percentage' ? (subtotal * coupon.value) / 100 : coupon.value;
  if (coupon.maxDiscount > 0) discount = Math.min(discount, coupon.maxDiscount);
  discount = roundMoney(Math.min(discount, subtotal));
  return { coupon, discount };
}

export async function calculateCartTotals(cart, userId = null) {
  const productIds = cart.items.map((i) => i.product);
  const products = await Product.find({ _id: { $in: productIds } }).lean();
  const byId = new Map(products.map((p) => [String(p._id), p]));

  const items = [];
  for (const item of cart.items) {
    const product = byId.get(String(item.product));
    if (!product || !product.isActive) continue;
    const variant = product.variants.find((v) => String(v._id) === String(item.variant));
    const unitPrice = roundMoney(product.price + (variant?.priceDelta || 0));
    const stock = variant ? variant.stock : product.stock;
    items.push({
      _id: item._id,
      product: {
        _id: product._id,
        name: product.name,
        slug: product.slug,
        sku: product.sku,
        images: product.images,
        price: product.price,
        stock: product.stock,
        brand: product.brand,
        category: product.category,
      },
      variant: variant ? { _id: variant._id, name: variant.name, options: variant.options } : null,
      quantity: item.quantity,
      unitPrice,
      lineTotal: roundMoney(unitPrice * item.quantity),
      availableStock: stock,
    });
  }
  const subtotal = roundMoney(items.reduce((sum, i) => sum + i.lineTotal, 0));
  let discountAmount = 0;
  let couponInfo = null;
  if (cart.couponCode) {
    try {
      const validated = await validateCoupon(cart.couponCode, subtotal, userId);
      discountAmount = validated.discount;
      couponInfo = {
        code: validated.coupon.code,
        type: validated.coupon.type,
        value: validated.coupon.value,
        description: validated.coupon.description,
      };
    } catch {
      cart.couponCode = '';
      await cart.save();
    }
  }
  const settings = await getSettings();
  const shippingCost = subtotal === 0 || subtotal >= settings.shipping.freeThreshold ? 0 : settings.shipping.defaultRate;
  const taxable = Math.max(0, subtotal - discountAmount);
  const taxRate = settings.tax.enabled ? settings.tax.ratePercent : 0;
  const taxAmount = roundMoney((taxable * taxRate) / 100);
  const total = roundMoney(taxable + shippingCost + taxAmount);
  return { items, subtotal, discountAmount, coupon: couponInfo, shippingCost, taxRate, taxAmount, total, currency: settings.store.currency };
}

export async function recordInteraction({ user, sessionId, product, type, query, rating, metadata }) {
  const [{ ProductInteraction }, { INTERACTION_WEIGHTS }] = await Promise.all([
    import('../models/index.js'),
    import('../config/constants.js'),
  ]);
  const weight = type === 'rating' && rating ? (INTERACTION_WEIGHTS[type] || 3) * (rating / 5) : (INTERACTION_WEIGHTS[type] || 1);
  await ProductInteraction.create({ user: user || null, sessionId: sessionId || '', product: product || null, type, weight, rating: rating || null, query: query || '', metadata: metadata || {} });
  if (type === 'purchase' && product) {
    await Product.updateOne({ _id: product }, { $inc: { soldCount: 1 } });
  }
}

export async function logRecommendationClick({ user, sessionId, product, context }) {
  if (!product) return;
  await Recommendation.updateOne(
    { user: user || null, sessionId: sessionId || '', context: context || 'homepage', generatedAt: { $gte: new Date(Date.now() - 24 * 60 * 60 * 1000) } },
    { $addToSet: { clickedProducts: product } },
    { sort: { generatedAt: -1 } }
  );
}
