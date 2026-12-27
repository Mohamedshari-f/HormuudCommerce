import mongoose from 'mongoose';

const recommendationSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true, default: null },
    sessionId: { type: String, index: true, default: '' },
    strategy: { type: String, enum: ['content', 'collaborative', 'hybrid', 'popular', 'trending', 'new-user'], required: true },
    algorithm: { type: String, default: 'hybrid-v1' },
    source: { type: String, enum: ['ml-service', 'backend-fallback'], default: 'ml-service' },
    context: { type: String, default: 'homepage' },
    items: [
      {
        product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
        score: { type: Number, required: true },
        method: { type: String, default: '' },
      },
    ],
    clickedProducts: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Product' }],
    convertedProducts: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Product' }],
    impressions: { type: Number, default: 1 },
    coldStart: { type: Boolean, default: false },
    generatedAt: { type: Date, default: Date.now, index: true },
  },
  { timestamps: true }
);

recommendationSchema.index({ generatedAt: -1, strategy: 1 });

export const Recommendation = mongoose.model('Recommendation', recommendationSchema);
