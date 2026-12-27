import Stripe from 'stripe';
import { env } from '../config/env.js';
import { PAYMENT_STATUS } from '../config/constants.js';
import { ApiError } from '../utils/ApiError.js';

const stripeClient = env.stripeSecretKey ? new Stripe(env.stripeSecretKey) : null;

export function getPaymentConfig() {
  const mode = env.paymentMode;
  return {
    mode,
    stripeConfigured: Boolean(stripeClient),
    sandboxNotice: 'Sandbox / demo payment mode: no real charge is made and no card data is collected.',
  };
}

/**
 * Processes checkout payment.
 * - sandbox mode explicitly returns status SANDBOX_AUTHORIZED (never PAID / real charge).
 * - stripe mode requires a real Stripe PaymentMethod and returns the actual provider response.
 */
export async function processPayment({ amount, currency, orderNumber, paymentMethodId, user, method }) {
  if (env.paymentMode === 'stripe') {
    if (!stripeClient) throw new ApiError(503, 'Stripe is configured as payment mode but STRIPE_SECRET_KEY is missing');
    if (!paymentMethodId) throw new ApiError(422, 'A valid Stripe payment method is required');
    const intent = await stripeClient.paymentIntents.create({
      amount: Math.round(amount * 100),
      currency: env.stripeCurrency,
      payment_method: paymentMethodId,
      confirm: true,
      automatic_payment_methods: { enabled: true, allow_redirects: 'never' },
      metadata: { orderNumber, userId: user._id.toString() },
      description: `Aurora Commerce order ${orderNumber}`,
    });
    const paid = intent.status === 'succeeded';
    return {
      provider: 'stripe',
      mode: 'live',
      status: paid ? PAYMENT_STATUS.PAID : PAYMENT_STATUS.REQUIRES_ACTION,
      transactionId: intent.id,
      providerResponse: { status: intent.status, clientSecret: intent.client_secret, amount: intent.amount },
      fundsCaptured: paid,
    };
  }

  return {
    provider: 'sandbox',
    mode: 'sandbox',
    status: PAYMENT_STATUS.SANDBOX_AUTHORIZED,
    transactionId: `SANDBOX-${Date.now()}-${orderNumber}`,
    providerResponse: {
      status: 'sandbox_authorized',
      captured: false,
      notice: 'Demo sandbox authorization only. No payment provider processed a real transaction.',
      requestedAmount: amount,
      requestedCurrency: currency,
      method: method || 'sandbox',
    },
    fundsCaptured: false,
  };
}

export async function refundPayment(payment) {
  if (payment.provider === 'stripe' && stripeClient && payment.transactionId) {
    const refund = await stripeClient.refunds.create({ payment_intent: payment.transactionId });
    return { status: PAYMENT_STATUS.REFUNDED, transactionId: refund.id, providerResponse: { status: refund.status } };
  }
  return {
    status: PAYMENT_STATUS.REFUNDED,
    transactionId: payment.transactionId,
    providerResponse: { status: 'sandbox_refunded', captured: false },
  };
}
