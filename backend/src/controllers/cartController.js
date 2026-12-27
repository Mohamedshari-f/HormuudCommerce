import { Cart, Product } from '../models/index.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ApiError } from '../utils/ApiError.js';
import { ok } from '../utils/response.js';
import { getOrCreateCart, calculateCartTotals, validateCoupon, recordInteraction } from '../services/pricing.js';
import { INTERACTION_TYPES } from '../config/constants.js';

export const getCart = asyncHandler(async (req, res) => {
  const cart = await getOrCreateCart(req);
  return ok(res, await calculateCartTotals(cart, req.user?._id));
});

export const addToCart = asyncHandler(async (req, res) => {
  const { productId, variantId = null, quantity = 1 } = req.body;
  const product = await Product.findOne({ _id: productId, isActive: true });
  if (!product) throw new ApiError(404, 'Product not found');
  const variant = variantId ? product.variants.find((v) => String(v._id) === String(variantId)) : null;
  if (variantId && !variant) throw new ApiError(404, 'Variant not found');
  const available = variant ? variant.stock : product.stock;
  if (available <= 0) throw new ApiError(400, 'Product is out of stock');

  const cart = await getOrCreateCart(req);
  const existing = cart.items.find((i) => String(i.product) === String(product._id) && String(i.variant || '') === String(variantId || ''));
  const desired = (existing?.quantity || 0) + Number(quantity);
  if (desired > available) throw new ApiError(400, `Only ${available} units available`);
  if (existing) {
    existing.quantity = desired;
    existing.unitPrice = product.price + (variant?.priceDelta || 0);
  } else {
    cart.items.push({ product: product._id, variant: variantId || null, quantity: Number(quantity), unitPrice: product.price + (variant?.priceDelta || 0) });
  }
  await cart.save();
  await recordInteraction({
    user: req.user?._id || null,
    sessionId: req.headers['x-session-id'] || req.ip,
    product: product._id,
    type: INTERACTION_TYPES.ADD_TO_CART,
    value: Number(quantity),
    metadata: { variant: variant?.name || '' },
  });
  return ok(res, await calculateCartTotals(cart, req.user?._id));
});

export const updateCartItem = asyncHandler(async (req, res) => {
  const { quantity } = req.body;
  if (!Number.isInteger(Number(quantity)) || Number(quantity) < 1) throw new ApiError(422, 'Quantity must be a positive integer');
  const cart = await getOrCreateCart(req);
  const item = cart.items.find((i) => String(i._id) === req.params.itemId);
  if (!item) throw new ApiError(404, 'Cart item not found');
  const product = await Product.findById(item.product);
  if (!product) throw new ApiError(404, 'Product no longer exists');
  const variant = item.variant ? product.variants.find((v) => String(v._id) === String(item.variant)) : null;
  const available = variant ? variant.stock : product.stock;
  if (Number(quantity) > available) throw new ApiError(400, `Only ${available} units available`);
  item.quantity = Number(quantity);
  await cart.save();
  return ok(res, await calculateCartTotals(cart, req.user?._id));
});

export const removeCartItem = asyncHandler(async (req, res) => {
  const cart = await getOrCreateCart(req);
  cart.items = cart.items.filter((i) => String(i._id) !== req.params.itemId);
  await cart.save();
  return ok(res, await calculateCartTotals(cart, req.user?._id));
});

export const clearCart = asyncHandler(async (req, res) => {
  const cart = await getOrCreateCart(req);
  cart.items = [];
  cart.couponCode = '';
  await cart.save();
  return ok(res, await calculateCartTotals(cart, req.user?._id));
});

export const applyCoupon = asyncHandler(async (req, res) => {
  const code = String(req.body.code || '').trim().toUpperCase();
  const cart = await getOrCreateCart(req);
  const totals = await calculateCartTotals(cart, req.user?._id);
  const { discount } = await validateCoupon(code, totals.subtotal, req.user?._id || null);
  cart.couponCode = code;
  await cart.save();
  return ok(res, { ...(await calculateCartTotals(cart, req.user?._id)), appliedDiscount: discount });
});

export const removeCoupon = asyncHandler(async (req, res) => {
  const cart = await getOrCreateCart(req);
  cart.couponCode = '';
  await cart.save();
  return ok(res, await calculateCartTotals(cart, req.user?._id));
});
