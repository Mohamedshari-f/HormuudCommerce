import { Order, Payment, Product, Coupon, Cart, Notification, User } from '../models/index.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ApiError } from '../utils/ApiError.js';
import { ok, paginationResult } from '../utils/response.js';
import { roundMoney } from '../utils/helpers.js';
import { getOrCreateCart, calculateCartTotals, recordInteraction, logRecommendationClick } from '../services/pricing.js';
import { processPayment, refundPayment, getPaymentConfig } from '../services/payment.js';
import { sendOrderConfirmation } from '../services/email.js';
import { ORDER_STATUS, PAYMENT_STATUS, SHIPPING_METHODS, INTERACTION_TYPES } from '../config/constants.js';

export const checkout = asyncHandler(async (req, res) => {
  const { shippingAddress, shippingMethod = 'standard', paymentMethod = 'sandbox', paymentMethodId, notes = '', couponCode } = req.body;
  const cart = await getOrCreateCart(req);
  if (couponCode) cart.couponCode = String(couponCode).toUpperCase();
  const totals = await calculateCartTotals(cart, req.user._id);
  if (!totals.items.length) throw new ApiError(400, 'Your cart is empty');
  for (const item of totals.items) {
    if (item.quantity > item.availableStock) {
      throw new ApiError(400, `Insufficient stock for ${item.product.name} (${item.availableStock} available)`);
    }
  }
  const shipping = SHIPPING_METHODS[shippingMethod] || SHIPPING_METHODS.standard;
  const shippingCost = totals.subtotal >= 150 ? 0 : shipping.price;
  const taxable = Math.max(0, totals.subtotal - totals.discountAmount);
  const taxAmount = roundMoney((taxable * totals.taxRate) / 100);
  const total = roundMoney(taxable + shippingCost + taxAmount);

  const order = await Order.create({
    orderNumber: undefined,
    user: req.user._id,
    items: totals.items.map((i) => ({
      product: i.product._id,
      name: i.product.name,
      sku: i.product.sku,
      image: i.product.images[0] || '',
      variantName: i.variant?.name || '',
      quantity: i.quantity,
      unitPrice: i.unitPrice,
      lineTotal: i.lineTotal,
    })),
    shippingAddress,
    shippingMethod,
    paymentMethod,
    subtotal: totals.subtotal,
    discountAmount: totals.discountAmount,
    couponCode: totals.coupon?.code || '',
    shippingCost,
    taxAmount,
    taxRate: totals.taxRate,
    total,
    timeline: [{ status: ORDER_STATUS.PENDING, note: 'Order placed' }],
    notes,
  });

  const paymentResult = await processPayment({
    amount: total,
    currency: totals.currency.toLowerCase(),
    orderNumber: order.orderNumber,
    paymentMethodId,
    user: req.user,
    method: paymentMethod,
  });

  order.paymentStatus = paymentResult.status;
  order.paymentProvider = paymentResult.provider;
  order.paymentReference = paymentResult.transactionId;
  order.status = paymentResult.fundsCaptured ? ORDER_STATUS.PROCESSING : ORDER_STATUS.PENDING;
  order.isDemo = paymentResult.mode === 'sandbox';
  order.timeline.push({
    status: order.status,
    note: paymentResult.fundsCaptured ? 'Payment captured by provider' : 'Sandbox authorization recorded — no real charge',
  });
  await order.save();

  await Payment.create({
    order: order._id,
    user: req.user._id,
    provider: paymentResult.provider,
    mode: paymentResult.mode,
    amount: total,
    currency: totals.currency.toLowerCase(),
    status: paymentResult.status,
    transactionId: paymentResult.transactionId,
    providerResponse: paymentResult.providerResponse,
    metadata: { orderNumber: order.orderNumber, sandboxDemo: paymentResult.mode === 'sandbox' },
  });

  for (const item of totals.items) {
    await Product.updateOne(
      { _id: item.product._id },
      { $inc: { stock: -item.quantity, soldCount: item.quantity } }
    );
    if (item.variant?._id) {
      await Product.updateOne(
        { _id: item.product._id, 'variants._id': item.variant._id },
        { $inc: { 'variants.$.stock': -item.quantity } }
      );
    }
    await recordInteraction({
      user: req.user._id,
      product: item.product._id,
      type: INTERACTION_TYPES.PURCHASE,
      value: item.quantity,
      metadata: { orderNumber: order.orderNumber },
    });
    await logRecommendationClick({ user: req.user._id, product: item.product._id, context: 'conversion' });
  }
  if (totals.coupon) await Coupon.updateOne({ code: totals.coupon.code }, { $inc: { usedCount: 1 } });
  cart.items = [];
  cart.couponCode = '';
  await cart.save();

  await Notification.create({
    user: req.user._id,
    type: 'order',
    title: `Order ${order.orderNumber} received`,
    message: paymentResult.mode === 'sandbox'
      ? 'Sandbox demo order placed. No real payment was processed.'
      : 'Your payment was captured and your order is being prepared.',
    link: `/account/orders/${order._id}`,
  });
  await sendOrderConfirmation(order, req.user).catch((err) => console.warn('[EMAIL]', err.message));

  return ok(res, { order, payment: paymentResult, paymentConfig: getPaymentConfig() }, 201);
});

export const getMyOrders = asyncHandler(async (req, res) => {
  const { status, q, page = 1, limit = 10 } = req.query;
  const filter = { user: req.user._id };
  if (status) filter.status = status;
  if (q) filter.$or = [{ orderNumber: new RegExp(q, 'i') }, { 'items.name': new RegExp(q, 'i') }];
  const p = Math.max(1, Number(page) || 1);
  const l = Math.min(50, Number(limit) || 10);
  const [items, total] = await Promise.all([
    Order.find(filter).sort({ createdAt: -1 }).skip((p - 1) * l).limit(l).lean(),
    Order.countDocuments(filter),
  ]);
  return ok(res, paginationResult(items, total, p, l));
});

export const getOrder = asyncHandler(async (req, res) => {
  const order = await Order.findById(req.params.id);
  if (!order) throw new ApiError(404, 'Order not found');
  if (req.user.role !== 'admin' && String(order.user) !== String(req.user._id)) {
    throw new ApiError(403, 'You cannot view this order');
  }
  const payments = await Payment.find({ order: order._id }).lean();
  return ok(res, { order, payments });
});

export const trackOrder = asyncHandler(async (req, res) => {
  const order = await Order.findOne({ orderNumber: req.params.orderNumber, user: req.user._id }).lean();
  if (!order) throw new ApiError(404, 'Order not found');
  return ok(res, {
    orderNumber: order.orderNumber,
    status: order.status,
    paymentStatus: order.paymentStatus,
    timeline: order.timeline,
    estimatedDeliveryDays: SHIPPING_METHODS[order.shippingMethod]?.days || 6,
  });
});

export const getAdminOrders = asyncHandler(async (req, res) => {
  const { status, paymentStatus, q, from, to, page = 1, limit = 20 } = req.query;
  const filter = {};
  if (status) filter.status = status;
  if (paymentStatus) filter.paymentStatus = paymentStatus;
  if (q) filter.$or = [{ orderNumber: new RegExp(q, 'i') }, { 'shippingAddress.fullName': new RegExp(q, 'i') }];
  if (from || to) filter.createdAt = { ...(from ? { $gte: new Date(from) } : {}), ...(to ? { $lte: new Date(to) } : {}) };
  const p = Math.max(1, Number(page) || 1);
  const l = Math.min(100, Number(limit) || 20);
  const [items, total] = await Promise.all([
    Order.find(filter).populate('user', 'name email').sort({ createdAt: -1 }).skip((p - 1) * l).limit(l).lean(),
    Order.countDocuments(filter),
  ]);
  return ok(res, paginationResult(items, total, p, l));
});

export const updateOrderStatus = asyncHandler(async (req, res) => {
  const { status, note = '' } = req.body;
  if (!Object.values(ORDER_STATUS).includes(status)) throw new ApiError(422, 'Invalid order status');
  const order = await Order.findById(req.params.id);
  if (!order) throw new ApiError(404, 'Order not found');
  order.status = status;
  order.timeline.push({ status, note: note || `Status updated to ${status}` });
  await order.save();
  await Notification.create({
    user: order.user,
    type: 'order',
    title: `Order ${order.orderNumber}: ${status}`,
    message: note || `Your order status is now ${status}.`,
    link: `/account/orders/${order._id}`,
  });
  return ok(res, order);
});

export const refundOrder = asyncHandler(async (req, res) => {
  const order = await Order.findById(req.params.id);
  if (!order) throw new ApiError(404, 'Order not found');
  if (order.status === ORDER_STATUS.REFUNDED) throw new ApiError(400, 'Order already refunded');
  const payments = await Payment.find({ order: order._id });
  for (const payment of payments) {
    const result = await refundPayment(payment);
    payment.status = result.status;
    payment.providerResponse = result.providerResponse;
    await payment.save();
  }
  order.status = ORDER_STATUS.REFUNDED;
  order.paymentStatus = PAYMENT_STATUS.REFUNDED;
  order.refundReason = req.body.reason || '';
  order.timeline.push({ status: ORDER_STATUS.REFUNDED, note: req.body.reason || 'Refund processed' });
  await order.save();
  await Notification.create({
    user: order.user,
    type: 'order',
    title: `Order ${order.orderNumber} refunded`,
    message: 'Your refund has been processed. Sandbox orders carry no real charge.',
    link: `/account/orders/${order._id}`,
  });
  return ok(res, order);
});

export const getInvoice = asyncHandler(async (req, res) => {
  const order = await Order.findById(req.params.id).populate('user', 'name email');
  if (!order) throw new ApiError(404, 'Order not found');
  if (req.user.role !== 'admin' && String(order.user._id) !== String(req.user._id)) {
    throw new ApiError(403, 'You cannot view this invoice');
  }
  const settings = (await import('../services/settings.js')).getSettings;
  const store = (await settings()).store;
  return ok(res, { order, store, paymentConfig: getPaymentConfig() });
});

export const getPaymentConfigController = asyncHandler(async (req, res) => {
  return ok(res, getPaymentConfig());
});

export async function getUserOrderProductIds(userId) {
  if (!userId) return [];
  const orders = await Order.find({ user: userId, status: { $nin: [ORDER_STATUS.CANCELLED, ORDER_STATUS.REFUNDED] } })
    .select('items.product').lean();
  return [...new Set(orders.flatMap((o) => o.items.map((i) => String(i.product))))];
}
