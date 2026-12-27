export const ROLES = Object.freeze({ CUSTOMER: 'customer', ADMIN: 'admin' });

export const ORDER_STATUS = Object.freeze({
  PENDING: 'pending',
  PROCESSING: 'processing',
  SHIPPED: 'shipped',
  DELIVERED: 'delivered',
  CANCELLED: 'cancelled',
  REFUNDED: 'refunded',
});

export const PAYMENT_STATUS = Object.freeze({
  PENDING: 'pending',
  SANDBOX_AUTHORIZED: 'sandbox_authorized',
  PAID: 'paid',
  FAILED: 'failed',
  REFUNDED: 'refunded',
  REQUIRES_ACTION: 'requires_action',
});

export const INTERACTION_TYPES = Object.freeze({
  VIEW: 'view',
  CLICK: 'click',
  SEARCH: 'search',
  WISHLIST: 'wishlist',
  ADD_TO_CART: 'add_to_cart',
  PURCHASE: 'purchase',
  RATING: 'rating',
});

export const INTERACTION_WEIGHTS = Object.freeze({
  view: 1,
  click: 1.5,
  search: 1,
  wishlist: 3,
  add_to_cart: 4,
  purchase: 6,
  rating: 3,
});

export const REVIEW_STATUS = Object.freeze({
  PENDING: 'pending',
  APPROVED: 'approved',
  REJECTED: 'rejected',
});

export const SHIPPING_METHODS = Object.freeze({
  standard: { label: 'Standard (5-7 business days)', price: 6.99, days: 6 },
  express: { label: 'Express (2-3 business days)', price: 14.99, days: 3 },
  overnight: { label: 'Overnight (1 business day)', price: 29.99, days: 1 },
});

export const DEFAULT_SETTINGS = Object.freeze({
  store: {
    name: 'Aurora Commerce',
    tagline: 'Intelligent shopping, curated for you',
    supportEmail: 'support@aurora-commerce.local',
    phone: '+1 (555) 014-2026',
    address: '240 Meridian Avenue, San Francisco, CA 94105',
    currency: 'USD',
    currencySymbol: '$',
    demoNotice: 'Demonstration platform with seeded demo catalog and interaction data.',
  },
  tax: { ratePercent: 8.25, enabled: true, label: 'Sales Tax' },
  shipping: { freeThreshold: 150, defaultRate: 6.99 },
  payment: {
    mode: 'sandbox',
    providers: ['sandbox', 'stripe'],
    sandboxNotice: 'Sandbox / demo payment mode: no real charge is made and no card data is collected.',
  },
  email: { enabled: false, from: 'Aurora Commerce <no-reply@aurora-commerce.local>' },
  recommender: {
    strategy: 'hybrid',
    contentWeight: 0.4,
    collaborativeWeight: 0.6,
    neighbors: 20,
    topK: 8,
  },
});
