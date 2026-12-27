import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { connectDatabase, disconnectDatabase } from '../config/db.js';
import {
  User, Address, Category, Brand, Product, Wishlist, Review, Order, Payment,
  Coupon, ProductInteraction, Recommendation, Notification, Banner,
  NewsletterSubscriber,
} from '../models/index.js';
import { seedDefaultSettings } from '../services/settings.js';
import { INTERACTION_WEIGHTS, ORDER_STATUS, PAYMENT_STATUS, SHIPPING_METHODS } from '../config/constants.js';
import { roundMoney, generateOrderNumber } from '../utils/helpers.js';
import {
  DEMO_CATEGORIES, DEMO_BRANDS, DEMO_PRODUCTS, DEMO_COUPONS, DEMO_BANNERS, DEMO_USERS,
} from './demoCatalog.js';

function mulberry32(seed) {
  return function random() {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(20261227);
const pick = (arr) => arr[Math.floor(rand() * arr.length)];
const daysAgo = (days) => new Date(Date.now() - days * 24 * 60 * 60 * 1000);

async function seed() {
  console.info('[SEED] Resetting demo collections...');
  await Promise.all([
    User.deleteMany({}), Address.deleteMany({}), Category.deleteMany({}), Brand.deleteMany({}),
    Product.deleteMany({}), Wishlist.deleteMany({}), Review.deleteMany({}), Order.deleteMany({}),
    Payment.deleteMany({}), Coupon.deleteMany({}), ProductInteraction.deleteMany({}),
    Recommendation.deleteMany({}), Notification.deleteMany({}), Banner.deleteMany({}),
    NewsletterSubscriber.deleteMany({}),
  ]);

  const categories = await Category.insertMany(DEMO_CATEGORIES);
  const brands = await Brand.insertMany(DEMO_BRANDS);
  const catBySlug = new Map(categories.map((c) => [c.slug, c]));
  const brandBySlug = new Map(brands.map((b) => [b.slug, b]));

  const products = await Product.insertMany(
    DEMO_PRODUCTS.map((p, idx) => {
      const attrs = p.attributes || {};
      return {
        ...p,
        slug: p.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''),
        category: catBySlug.get(p.category)._id,
        brand: brandBySlug.get(p.brand)._id,
        cost: roundMoney(p.price * 0.58),
        specifications: Object.entries(attrs).map(([key, value]) => ({ key, value })),
        variants: (p.variants || []).map((v) => ({ ...v, options: v.options || [] })),
        isDemo: true,
        createdAt: daysAgo(120 - idx * 2),
      };
    })
  );
  const prodByCat = new Map();
  for (const p of products) {
    const key = String(p.category);
    if (!prodByCat.has(key)) prodByCat.set(key, []);
    prodByCat.get(key).push(p);
  }
  console.info(`[SEED] Created ${products.length} products, ${categories.length} categories, ${brands.length} brands`);

  const users = await User.insertMany(
    await Promise.all(DEMO_USERS.map(async (u) => ({
      name: u.name, email: u.email, password: await bcrypt.hash(u.password, 10), role: u.role,
      isDemo: true, emailVerified: true, phone: `+1 (555) ${Math.floor(100 + rand() * 899)}-${Math.floor(1000 + rand() * 8999)}`,
    })))
  );
  const customers = users.filter((u) => u.role === 'customer');
  const admin = users.find((u) => u.role === 'admin');

  await Address.insertMany(customers.map((u, i) => ({
    user: u._id, label: 'home', fullName: u.name, line1: `${100 + i * 17} Harbourview Street`,
    city: pick(['San Francisco', 'Seattle', 'Austin', 'Boston', 'Denver']),
    state: pick(['CA', 'WA', 'TX', 'MA', 'CO']),
    postalCode: `${94100 + i * 113}`, country: 'United States',
    phone: u.phone, isDefault: true,
  })));
  await Wishlist.insertMany(customers.map((u) => ({ user: u._id, products: [] })));

  const interactions = [];
  const orders = [];
  const payments = [];
  const reviews = [];
  const recommendations = [];
  const categoryIds = categories.map((c) => String(c._id));

  for (const [uIdx, u] of customers.entries()) {
    const preferred = DEMO_USERS[uIdx].interest.map((slug) => String(catBySlug.get(slug)._id));
    const other = categoryIds.filter((id) => !preferred.includes(id));
    const userProducts = new Map();
    for (const p of products) {
      const inPreferred = preferred.includes(String(p.category));
      const affinity = inPreferred ? 0.78 : 0.08;
      if (rand() < affinity + (p.isFeatured ? 0.1 : 0)) {
        userProducts.set(String(p._id), { product: p, affinity: inPreferred ? 1 : 0.25 });
      }
    }
    const chosen = [...userProducts.values()];
    if (chosen.length < 8) {
      for (const p of products.slice(0, 12)) if (!userProducts.has(String(p._id))) chosen.push({ product: p, affinity: 0.3 });
    }

    for (const { product: p, affinity } of chosen) {
      const days = 5 + Math.floor(rand() * 110);
      const baseTypes = affinity > 0.5
        ? ['view', 'view', 'click', 'wishlist', 'add_to_cart', 'purchase', 'rating']
        : ['view', 'click'];
      const types = baseTypes.filter(() => rand() < (affinity > 0.5 ? 0.88 : 0.6));
      for (const type of types) {
        const rating = type === 'rating' ? Math.min(5, Math.max(3, Math.round(3.4 + affinity + rand() * 1.2))) : null;
        interactions.push({
          user: u._id, sessionId: `seed-session-${uIdx}`,
          product: p._id, type, rating,
          weight: type === 'rating' && rating
            ? INTERACTION_WEIGHTS.rating * (rating / 5)
            : INTERACTION_WEIGHTS[type],
          value: 1, createdAt: daysAgo(Math.max(0, days - Math.floor(rand() * 8))),
        });
      }
    }
    for (let s = 0; s < 8; s++) {
      interactions.push({
        user: null, sessionId: `anon-${uIdx}-${s}`,
        product: pick(products)._id, type: pick(['view', 'click']),
        weight: 1, value: 1, createdAt: daysAgo(Math.floor(rand() * 100)),
      });
    }

    const purchased = chosen.filter((x) => x.affinity > 0.5 && ['add_to_cart', 'purchase'].some((t) => interactions.some((i) => String(i.user) === String(u._id) && String(i.product) === String(x.product._id) && i.type === t)));
    const orderProducts = (purchased.length ? purchased : chosen.slice(0, 2)).slice(0, 4);
    const numOrders = 2 + Math.floor(rand() * 2);
    for (let oi = 0; oi < numOrders; oi++) {
      const batch = orderProducts.filter(() => rand() < 0.75).slice(0, 3);
      if (!batch.length) continue;
      const items = batch.map(({ product: p }) => ({
        product: p._id, name: p.name, sku: p.sku, image: p.images[0] || '',
        variantName: p.variants[0]?.name || '', quantity: 1 + Math.floor(rand() * 2),
        unitPrice: p.price, lineTotal: p.price,
      }));
      for (const item of items) item.lineTotal = roundMoney(item.unitPrice * item.quantity);
      const subtotal = roundMoney(items.reduce((s, x) => s + x.lineTotal, 0));
      const shippingCost = subtotal >= 150 ? 0 : SHIPPING_METHODS.standard.price;
      const taxAmount = roundMoney(subtotal * 0.0825);
      const total = roundMoney(subtotal + shippingCost + taxAmount);
      const status = oi === 0 ? ORDER_STATUS.DELIVERED : pick([ORDER_STATUS.DELIVERED, ORDER_STATUS.SHIPPED, ORDER_STATUS.PROCESSING]);
      const createdAt = daysAgo(85 - oi * 22 - Math.floor(rand() * 10));
      const order = await Order.create({
        orderNumber: generateOrderNumber(), user: u._id, items,
        shippingAddress: {
          fullName: u.name, line1: `${100 + uIdx * 17} Harbourview Street`,
          city: 'San Francisco', state: 'CA', postalCode: '94105', country: 'United States', phone: u.phone,
        },
        shippingMethod: 'standard', paymentMethod: 'sandbox',
        paymentStatus: PAYMENT_STATUS.SANDBOX_AUTHORIZED, paymentProvider: 'sandbox',
        paymentReference: `SANDBOX-SEED-${uIdx}-${oi}`,
        status, subtotal, discountAmount: 0, shippingCost, taxAmount, taxRate: 8.25, total,
        isDemo: true, createdAt,
        timeline: [
          { status: ORDER_STATUS.PENDING, note: 'Sandbox demo order placed', at: createdAt },
          { status, note: `Demo status: ${status}`, at: new Date(createdAt.getTime() + 2 * 86400000) },
        ],
      });
      orders.push(order);
      await Payment.create({
        order: order._id, user: u._id, provider: 'sandbox', mode: 'sandbox',
        amount: total, currency: 'usd', status: PAYMENT_STATUS.SANDBOX_AUTHORIZED,
        transactionId: order.paymentReference,
        providerResponse: { status: 'sandbox_authorized', captured: false, demo: true },
        metadata: { seededDemo: true }, createdAt,
      });
      for (const item of items) {
        interactions.push({
          user: u._id, product: item.product, type: 'purchase', weight: INTERACTION_WEIGHTS.purchase,
          value: item.quantity, createdAt,
        });
      }
    }

    const reviewed = chosen.slice(0, 2 + Math.floor(rand() * 2));
    for (const { product: p, affinity } of reviewed) {
      if (reviews.some((r) => String(r.user) === String(u._id) && String(r.product) === String(p._id))) continue;
      const rating = Math.min(5, Math.max(3, Math.round(3.5 + affinity + rand())));
      reviews.push({
        product: p._id, user: u._id, order: orders.find((o) => String(o.user) === String(u._id))?._id || null,
        rating, title: `${rating >= 5 ? 'Excellent' : rating >= 4 ? 'Thoughtful' : 'Solid'} ${p.brand?.name || ''} design`,
        comment: `Tested the ${p.name} over several weeks. Build quality and everyday performance matched the description, and it fit well into my routine. Clearly marked as seeded demo feedback.`,
        status: 'approved', verifiedPurchase: true, createdAt: daysAgo(Math.floor(rand() * 60)),
      });
    }
  }

  await ProductInteraction.insertMany(interactions);
  await Review.insertMany(reviews);
  const reviewAgg = await Review.aggregate([
    { $match: { status: 'approved' } },
    { $group: { _id: '$product', avg: { $avg: '$rating' }, count: { $sum: 1 } } },
  ]);
  for (const r of reviewAgg) {
    await Product.updateOne({ _id: r._id }, { ratingAverage: Math.round(r.avg * 10) / 10, reviewCount: r.count });
  }

  await Coupon.insertMany(DEMO_COUPONS);
  await Banner.insertMany(DEMO_BANNERS);
  await NewsletterSubscriber.insertMany(['alex@example.com', 'sam@example.com', 'team@example.org'].map((email) => ({ email, source: 'demo-seed' })));
  await seedDefaultSettings();

  for (const u of customers.slice(0, 4)) {
    await Notification.create([
      { user: u._id, type: 'order', title: 'Demo order shipped', message: 'Your seeded demonstration order is on its way.', link: '/account/orders', isRead: true },
      { user: u._id, type: 'recommendation', title: 'New AI picks ready', message: 'Your personalized hybrid recommendations have been refreshed.', link: '/account/recommendations' },
    ]);
  }
  await Notification.create({
    user: admin._id, type: 'system', title: 'Demo environment initialized',
    message: 'Seeded catalog, interactions, orders and reviews are ready for ML training. All data is clearly marked as demo data.',
    link: '/admin/recommendations',
  });

  console.info(`[SEED] Created ${users.length} users, ${orders.length} orders, ${interactions.length} interactions, ${reviews.length} reviews`);
  console.info('[SEED] Demo accounts:');
  console.info('  Customer: elena@demo.aurora.local / DemoPass123');
  console.info('  Admin:    admin@demo.aurora.local / AdminPass123');
  console.info('[SEED] Remember to run the ML training script to build recommendation artifacts.');
}

connectDatabase()
  .then(seed)
  .catch((err) => { console.error('[SEED] Failed:', err); process.exitCode = 1; })
  .finally(disconnectDatabase);
