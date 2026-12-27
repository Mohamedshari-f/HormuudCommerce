import { Wishlist, Product } from '../models/index.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ApiError } from '../utils/ApiError.js';
import { ok } from '../utils/response.js';
import { recordInteraction } from '../services/pricing.js';
import { INTERACTION_TYPES } from '../config/constants.js';

async function getOrCreateWishlist(userId) {
  let wishlist = await Wishlist.findOne({ user: userId });
  if (!wishlist) wishlist = await Wishlist.create({ user: userId, products: [] });
  return wishlist;
}

export const getWishlist = asyncHandler(async (req, res) => {
  const wishlist = await getOrCreateWishlist(req.user._id);
  const products = await Product.find({ _id: { $in: wishlist.products }, isActive: true })
    .populate([{ path: 'category', select: 'name slug' }, { path: 'brand', select: 'name slug' }])
    .lean();
  return ok(res, { products: products.map((p) => ({ ...p, inWishlist: true })) });
});

export const toggleWishlist = asyncHandler(async (req, res) => {
  const { productId } = req.body;
  const product = await Product.findOne({ _id: productId, isActive: true });
  if (!product) throw new ApiError(404, 'Product not found');
  const wishlist = await getOrCreateWishlist(req.user._id);
  const idx = wishlist.products.findIndex((id) => String(id) === String(product._id));
  let added;
  if (idx >= 0) {
    wishlist.products.splice(idx, 1);
    added = false;
  } else {
    wishlist.products.push(product._id);
    added = true;
    await recordInteraction({
      user: req.user._id,
      product: product._id,
      type: INTERACTION_TYPES.WISHLIST,
      metadata: { action: 'add' },
    });
  }
  await wishlist.save();
  return ok(res, { added, productIds: wishlist.products.map(String) });
});

export const removeFromWishlist = asyncHandler(async (req, res) => {
  const wishlist = await getOrCreateWishlist(req.user._id);
  wishlist.products = wishlist.products.filter((id) => String(id) !== req.params.productId);
  await wishlist.save();
  return ok(res, { productIds: wishlist.products.map(String) });
});
