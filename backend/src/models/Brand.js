import mongoose from 'mongoose';
import { slugify } from '../utils/helpers.js';

const brandSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    slug: { type: String, required: true, unique: true, lowercase: true, index: true },
    description: { type: String, default: '', maxlength: 500 },
    logo: { type: String, default: '' },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

brandSchema.pre('validate', function setSlug(next) {
  if (this.name && !this.slug) this.slug = slugify(this.name);
  next();
});

export const Brand = mongoose.model('Brand', brandSchema);
