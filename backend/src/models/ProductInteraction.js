import mongoose from 'mongoose';
import { INTERACTION_TYPES, INTERACTION_WEIGHTS } from '../config/constants.js';

const interactionSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true, default: null },
    sessionId: { type: String, index: true, default: '' },
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', index: true, default: null },
    type: { type: String, enum: Object.values(INTERACTION_TYPES), required: true, index: true },
    weight: { type: Number, default: 1, min: 0 },
    rating: { type: Number, min: 1, max: 5, default: null },
    query: { type: String, default: '' },
    value: { type: Number, default: 1 },
    metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
    createdAt: { type: Date, default: Date.now, index: true },
  },
  { timestamps: false }
);

interactionSchema.index({ user: 1, product: 1, type: 1 });
interactionSchema.index({ createdAt: -1 });
interactionSchema.index({ type: 1, createdAt: -1 });

interactionSchema.pre('validate', function setWeight(next) {
  if (!this.weight || this.weight === 1) {
    const base = INTERACTION_WEIGHTS[this.type] || 1;
    this.weight = this.type === 'rating' && this.rating ? base * (this.rating / 5) : base;
  }
  next();
});

export const ProductInteraction = mongoose.model('ProductInteraction', interactionSchema);
