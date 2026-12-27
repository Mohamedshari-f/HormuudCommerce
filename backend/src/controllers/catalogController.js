import { Product, Category, Brand, ProductInteraction, Order, Recommendation } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ok, paginationResult } from '../utils/response.js';
import { escapeRegex, slugify } from '../utils/helpers.js';
import { mlRequest } from '../services/mlClient.js';

const POPULATE = [
  { path: 'category', select: 'name slug icon image' },
  { path: 'brand', select: 'name slug logo' },
];

function parsePositiveInt(value, fallback) {
  const n = Number(value);
  return Number.isInteger(n) && n > 0 ? n : fallback;
}

export const listProducts = asyncHandler(async (req, res) => {
  const {
    q, category, brand, minPrice, maxPrice, minRating, inStock, featured,
    newArrival, bestSeller, tag, sort = 'popular', page = 1, limit = 12, ids,
  } = req.query;

  const filter = { isActive: true };
  if (ids) {
    const idList = String(ids).split(',').filter((x) => /^[a-fA-F0-9]{24}$/.test(x));
    filter._id = { $in: idList };
  }
  if (category) {
    const cat = await Category.findOne({ $or: [{ slug: category }, { _id: /^[a-fA-F0-9]{24}$/.test(category) ? category : null }] });
    if (!cat) return ok(res, paginationResult([], 0, 1, parsePositiveInt(limit, 12)));
    filter.category = cat._id;
  }
  if (brand) {
    const br = await Brand.findOne({ $or: [{ slug: brand }, { _id: /^[a-fA-F0-9]{24}$/.test(brand) ? brand : null }] });
    if (!br) return ok(res, paginationResult([], 0, 1, parsePositiveInt(limit, 12)));
    filter.brand = br._id;
  }
  if (q) {
    const rx = new RegExp(escapeRegex(String(q).trim()), 'i');
    filter.$or = [{ name: rx }, { sku: rx }, { shortDescription: rx }, { description: rx }, { tags: rx }];
  }
  if (minPrice !== undefined || maxPrice !== undefined) {
    filter.price = {};
    if (minPrice !== undefined) filter.price.$gte = Number(minPrice) || 0;
    if (maxPrice !== undefined) filter.price.$lte = Number(maxPrice) || Number.MAX_SAFE_INTEGER;
  }
  if (minRating) filter.ratingAverage = { $gte: Number(minRating) };
  if (inStock === 'true') filter.stock = { $gt: 0 };
  if (featured === 'true') filter.isFeatured = true;
  if (newArrival === 'true') filter.isNewArrival = true;
  if (bestSeller === 'true') filter.isBestSeller = true;
  if (tag) filter.tags = String(tag).toLowerCase();

  const sortMap = {
    popular: { soldCount: -1, ratingAverage: -1 },
    price_asc: { price: 1 },
    price_desc: { price: -1 },
    rating: { ratingAverage: -1, reviewCount: -1 },
    newest: { createdAt: -1 },
    discount: { discountPercent: -1 },
    name: { name: 1 },
  };
  const pageNum = parsePositiveInt(page, 1);
  const limitNum = Math.min(60, parsePositiveInt(limit, 12));
  const [items, total] = await Promise.all([
    Product.find(filter).populate(POPULATE).sort(sortMap[sort] || sortMap.popular).skip((pageNum - 1) * limitNum).limit(limitNum).lean(),
    Product.countDocuments(filter),
  ]);
  return ok(res, paginationResult(items, total, pageNum, limitNum));
});

export const getProduct = asyncHandler(async (req, res) => {
  const product = await Product.findOne({
    $or: [{ slug: req.params.id }, { _id: /^[a-fA-F0-9]{24}$/.test(req.params.id) ? req.params.id : null }],
    isActive: true,
  }).populate(POPULATE).lean();
  if (!product) throw new ApiError(404, 'Product not found');

  await Product.updateOne({ _id: product._id }, { $inc: { viewCount: 1 } });
  await ProductInteraction.create({
    user: req.user?._id || null,
    sessionId: req.headers['x-session-id'] || req.ip,
    product: product._id,
    type: 'view',
    metadata: { source: req.query.source || 'direct' },
  });

  const [reviews, related] = await Promise.all([
    (await import('./reviewController.js')).getProductReviewsData(product._id),
    Product.find({ category: product.category, _id: { $ne: product._id }, isActive: true })
      .populate(POPULATE).sort({ soldCount: -1 }).limit(4).lean(),
  ]);

  const fbt = await frequentlyBoughtTogetherData(product._id);
  return ok(res, { product, reviews, related, frequentlyBoughtTogether: fbt });
});

export async function frequentlyBoughtTogetherData(productId, limit = 4) {
  const orders = await Order.find({ 'items.product': productId, status: { $nin: ['cancelled', 'refunded'] } })
    .select('items.product').limit(500).lean();
  const counts = new Map();
  for (const order of orders) {
    const ids = new Set(order.items.map((i) => String(i.product)));
    ids.delete(String(productId));
    for (const id of ids) counts.set(id, (counts.get(id) || 0) + 1);
  }
  const ranked = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, limit);
  const products = await Product.find({ _id: { $in: ranked.map(([id]) => id) }, isActive: true })
    .populate(POPULATE).lean();
  const byId = new Map(products.map((p) => [String(p._id), p]));
  return ranked.map(([id, frequency]) => ({ product: byId.get(id), frequency })).filter((x) => x.product);
}

export const getFbt = asyncHandler(async (req, res) => {
  const items = await frequentlyBoughtTogetherData(req.params.id, Number(req.query.limit) || 4);
  return ok(res, items);
});

export const autocomplete = asyncHandler(async (req, res) => {
  const q = String(req.query.q || '').trim();
  if (q.length < 2) return ok(res, []);
  const rx = new RegExp(escapeRegex(q), 'i');
  const [products, categories] = await Promise.all([
    Product.find({ isActive: true, $or: [{ name: rx }, { sku: rx }, { tags: rx }] })
      .select('name slug price images category').populate('category', 'name').limit(6).lean(),
    Category.find({ isActive: true, name: rx }).select('name slug').limit(3).lean(),
  ]);
  return ok(res, { products, categories });
});

export const getFacets = asyncHandler(async (req, res) => {
  const [categories, brands, priceStats] = await Promise.all([
    Category.find({ isActive: true }).sort({ sortOrder: 1, name: 1 }).lean(),
    Brand.find({ isActive: true }).sort({ name: 1 }).lean(),
    Product.aggregate([
      { $match: { isActive: true } },
      { $group: { _id: null, min: { $min: '$price' }, max: { $max: '$price' }, avg: { $avg: '$price' } } },
    ]),
  ]);
  return ok(res, { categories, brands, priceRange: priceStats[0] || { min: 0, max: 0, avg: 0 } });
});

export const getHomeSections = asyncHandler(async (req, res) => {
  const [featured, trending, newArrivals, bestSellers, specialOffers, categories, banners] = await Promise.all([
    Product.find({ isActive: true, isFeatured: true }).populate(POPULATE).sort({ soldCount: -1 }).limit(8).lean(),
    Product.find({ isActive: true }).populate(POPULATE).sort({ viewCount: -1, soldCount: -1 }).limit(8).lean(),
    Product.find({ isActive: true, isNewArrival: true }).populate(POPULATE).sort({ createdAt: -1 }).limit(8).lean(),
    Product.find({ isActive: true, isBestSeller: true }).populate(POPULATE).sort({ soldCount: -1 }).limit(8).lean(),
    Product.find({ isActive: true, discountPercent: { $gte: 15 } }).populate(POPULATE).sort({ discountPercent: -1 }).limit(8).lean(),
    Category.find({ isActive: true }).sort({ sortOrder: 1 }).lean(),
    (await import('./marketingController.js')).getActiveBannersData(),
  ]);
  return ok(res, { featured, trending, newArrivals, bestSellers, specialOffers, categories, banners });
});

export const getAdminProducts = asyncHandler(async (req, res) => {
  const { q, category, brand, lowStock, page = 1, limit = 20 } = req.query;
  const filter = {};
  if (q) filter.$or = [{ name: new RegExp(escapeRegex(q), 'i') }, { sku: new RegExp(escapeRegex(q), 'i') }];
  if (category) filter.category = category;
  if (brand) filter.brand = brand;
  if (lowStock === 'true') filter.$expr = { $lte: ['$stock', '$lowStockThreshold'] };
  const pageNum = parsePositiveInt(page, 1);
  const limitNum = Math.min(100, parsePositiveInt(limit, 20));
  const [items, total] = await Promise.all([
    Product.find(filter).populate(POPULATE).sort({ createdAt: -1 }).skip((pageNum - 1) * limitNum).limit(limitNum).lean(),
    Product.countDocuments(filter),
  ]);
  return ok(res, paginationResult(items, total, pageNum, limitNum));
});

export const createProduct = asyncHandler(async (req, res) => {
  const data = { ...req.body };
  if (!data.slug) data.slug = slugify(data.name);
  if (Array.isArray(data.images) && data.images.length === 0) delete data.images;
  const product = await Product.create(data);
  await product.populate(POPULATE);
  return ok(res, product, 201);
});

export const updateProduct = asyncHandler(async (req, res) => {
  const product = await Product.findById(req.params.id);
  if (!product) throw new ApiError(404, 'Product not found');
  const allowed = Object.keys(Product.schema.paths).filter((k) => !['_id', '__v', 'createdAt', 'updatedAt'].includes(k));
  for (const key of Object.keys(req.body)) {
    if (allowed.includes(key)) product[key] = req.body[key];
  }
  await product.save();
  await product.populate(POPULATE);
  return ok(res, product);
});

export const deleteProduct = asyncHandler(async (req, res) => {
  const product = await Product.findByIdAndDelete(req.params.id);
  if (!product) throw new ApiError(404, 'Product not found');
  return ok(res, { deleted: true, id: product._id });
});

export const uploadProductImages = asyncHandler(async (req, res) => {
  if (!req.files?.length) throw new ApiError(400, 'No image files uploaded');
  const urls = req.files.map((file) => `/uploads/${file.filename}`);
  return ok(res, { urls }, 201);
});

export const getCategories = asyncHandler(async (req, res) => {
  const categories = await Category.find({ isActive: true }).sort({ sortOrder: 1, name: 1 }).lean();
  return ok(res, categories);
});

export const createCategory = asyncHandler(async (req, res) => {
  const category = await Category.create(req.body);
  return ok(res, category, 201);
});

export const updateCategory = asyncHandler(async (req, res) => {
  const category = await Category.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
  if (!category) throw new ApiError(404, 'Category not found');
  return ok(res, category);
});

export const deleteCategory = asyncHandler(async (req, res) => {
  const used = await Product.exists({ category: req.params.id });
  if (used) throw new ApiError(409, 'Cannot delete a category that has products');
  const category = await Category.findByIdAndDelete(req.params.id);
  if (!category) throw new ApiError(404, 'Category not found');
  return ok(res, { deleted: true });
});

export const getBrands = asyncHandler(async (req, res) => {
  return ok(res, await Brand.find({ isActive: true }).sort({ name: 1 }).lean());
});

export const createBrand = asyncHandler(async (req, res) => {
  return ok(res, await Brand.create(req.body), 201);
});

export const updateBrand = asyncHandler(async (req, res) => {
  const brand = await Brand.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
  if (!brand) throw new ApiError(404, 'Brand not found');
  return ok(res, brand);
});

export const deleteBrand = asyncHandler(async (req, res) => {
  const used = await Product.exists({ brand: req.params.id });
  if (used) throw new ApiError(409, 'Cannot delete a brand that has products');
  const brand = await Brand.findByIdAndDelete(req.params.id);
  if (!brand) throw new ApiError(404, 'Brand not found');
  return ok(res, { deleted: true });
});
