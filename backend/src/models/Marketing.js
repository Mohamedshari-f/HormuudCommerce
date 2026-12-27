import mongoose from 'mongoose';

const newsletterSchema = new mongoose.Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    source: { type: String, default: 'footer' },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export const NewsletterSubscriber = mongoose.model('NewsletterSubscriber', newsletterSchema);

const bannerSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, maxlength: 160 },
    subtitle: { type: String, default: '', maxlength: 300 },
    ctaText: { type: String, default: 'Shop now' },
    link: { type: String, default: '/shop' },
    image: { type: String, default: '' },
    position: { type: String, enum: ['hero', 'promo', 'category'], default: 'promo' },
    theme: { type: String, default: 'navy' },
    isActive: { type: Boolean, default: true },
    sortOrder: { type: Number, default: 0 },
  },
  { timestamps: true }
);

export const Banner = mongoose.model('Banner', bannerSchema);
