import mongoose from 'mongoose';
import { slugify } from '../utils/helpers.js';

const variantSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    sku: { type: String, required: true, trim: true, uppercase: true },
    options: [{ key: String, value: String }],
    priceDelta: { type: Number, default: 0 },
    stock: { type: Number, default: 0, min: 0 },
  },
  { _id: true }
);

const productSchema = new mongoose.Schema(
  {
    name: { type: String, required: [true, 'Product name is required'], trim: true, maxlength: 160 },
    slug: { type: String, required: true, unique: true, lowercase: true, index: true },
    sku: { type: String, required: true, unique: true, uppercase: true, trim: true },
    shortDescription: { type: String, default: '', maxlength: 300 },
    description: { type: String, required: true, maxlength: 5000 },
    category: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', required: true, index: true },
    brand: { type: mongoose.Schema.Types.ObjectId, ref: 'Brand', required: true, index: true },
    price: { type: Number, required: true, min: 0 },
    compareAtPrice: { type: Number, default: 0, min: 0 },
    cost: { type: Number, default: 0, min: 0 },
    discountPercent: { type: Number, default: 0, min: 0, max: 95 },
    stock: { type: Number, required: true, default: 0, min: 0 },
    lowStockThreshold: { type: Number, default: 8 },
    images: [{ type: String, required: true }],
    variants: [variantSchema],
    attributes: { type: Map, of: String, default: {} },
    specifications: [{ key: String, value: String }],
    tags: [{ type: String, trim: true, lowercase: true }],
    ratingAverage: { type: Number, default: 0, min: 0, max: 5 },
    reviewCount: { type: Number, default: 0, min: 0 },
    soldCount: { type: Number, default: 0, min: 0 },
    viewCount: { type: Number, default: 0, min: 0 },
    isFeatured: { type: Boolean, default: false, index: true },
    isNewArrival: { type: Boolean, default: false },
    isBestSeller: { type: Boolean, default: false },
    isDemo: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true }
);

productSchema.index({ name: 'text', description: 'text', shortDescription: 'text', tags: 'text', sku: 'text' });
productSchema.index({ price: 1, ratingAverage: -1 });
productSchema.index({ category: 1, brand: 1, price: 1 });
productSchema.index({ createdAt: -1 });

productSchema.pre('validate', function prepareProduct(next) {
  if (this.name && !this.slug) this.slug = slugify(this.name);
  if (this.compareAtPrice > this.price) {
    this.discountPercent = Math.round(((this.compareAtPrice - this.price) / this.compareAtPrice) * 100);
  } else if (this.discountPercent > 0 && this.price > 0) {
    this.compareAtPrice = Math.round(this.price / (1 - this.discountPercent / 100) * 100) / 100;
  } else {
    this.discountPercent = 0;
  }
  next();
});

export const Product = mongoose.model('Product', productSchema);
