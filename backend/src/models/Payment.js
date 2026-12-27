import mongoose from 'mongoose';
import { PAYMENT_STATUS } from '../config/constants.js';

const paymentSchema = new mongoose.Schema(
  {
    order: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', required: true, index: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    provider: { type: String, required: true, enum: ['sandbox', 'stripe'] },
    mode: { type: String, required: true, enum: ['sandbox', 'live'] },
    amount: { type: Number, required: true, min: 0 },
    currency: { type: String, default: 'usd' },
    status: { type: String, enum: Object.values(PAYMENT_STATUS), required: true },
    transactionId: { type: String, default: '' },
    providerResponse: { type: mongoose.Schema.Types.Mixed, default: {} },
    metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);

export const Payment = mongoose.model('Payment', paymentSchema);
