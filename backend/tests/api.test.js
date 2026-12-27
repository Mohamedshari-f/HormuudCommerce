import { before, after, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';

process.env.NODE_ENV = 'test';
process.env.MONGODB_URI = 'mongodb://127.0.0.1:27017/aurora_commerce_test';
process.env.PAYMENT_MODE = 'sandbox';

const { createApp } = await import('../src/app.js');
const { connectDatabase, disconnectDatabase } = await import('../src/config/db.js');
const { User, Category, Brand, Product, Coupon, ProductInteraction } = await import('../src/models/index.js');
const mongoose = (await import('mongoose')).default;

const app = createApp();
let userToken;
let adminToken;
let userId;
let product;
let category;
let brand;
let orderId;

const signup = { name: 'Test Customer', email: 'test.customer@example.com', password: 'TestPass123' };
const adminCreds = { email: 'test.admin@example.com', password: 'AdminPass123' };

before(async () => {
  await connectDatabase();
  await mongoose.connection.dropDatabase();
  category = await Category.create({ name: 'Audio', slug: 'audio', icon: '🎧', description: 'Test audio category', sortOrder: 1 });
  brand = await Brand.create({ name: 'Sonora', slug: 'sonora', description: 'Test brand' });
  product = await Product.create({
    name: 'Sonora Studio Headphones', sku: 'TEST-SKU-01', shortDescription: 'Wireless studio headphones',
    description: 'Demonstration product for API integration tests with rich descriptive text.',
    category: category._id, brand: brand._id, price: 199.99, compareAtPrice: 249.99,
    stock: 25, lowStockThreshold: 5, images: ['https://placehold.co/600x400.png'],
    tags: ['audio', 'wireless', 'headphones'], isActive: true, isFeatured: true,
    specifications: [{ key: 'Battery', value: '40h' }],
  });
  await Coupon.create({ code: 'TEST10', type: 'percentage', value: 10, minOrderAmount: 0, isActive: true });
  await User.create({ name: 'Test Admin', email: adminCreds.email, password: adminCreds.password, role: 'admin' });
  const reg = await request(app).post('/api/auth/register').send(signup);
  assert.equal(reg.status, 201);
  userToken = reg.body.data.token;
  userId = reg.body.data.user._id;
  const adm = await request(app).post('/api/auth/admin-login').send(adminCreds);
  assert.equal(adm.status, 200);
  adminToken = adm.body.data.token;
});

after(async () => {
  await mongoose.connection.dropDatabase();
  await disconnectDatabase();
});

describe('Aurora API', () => {
  it('reports health and sandbox payment mode', async () => {
    const res = await request(app).get('/api/health');
    assert.equal(res.status, 200);
    assert.equal(res.body.status, 'ok');
    assert.equal(res.body.paymentMode, 'sandbox');
  });

  it('authenticates, returns profile and rejects weak admin access', async () => {
    const me = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${userToken}`);
    assert.equal(me.status, 200);
    assert.equal(me.body.data.user.email, signup.email);
    const forbidden = await request(app).get('/api/admin/dashboard').set('Authorization', `Bearer ${userToken}`);
    assert.equal(forbidden.status, 403);
  });

  it('supports full address CRUD', async () => {
    const auth = `Bearer ${userToken}`;
    const created = await request(app).post('/api/auth/addresses').set('Authorization', auth).send({
      label: 'home', fullName: 'Test Customer', line1: '1 Demo Street', city: 'San Francisco', state: 'CA', postalCode: '94105', country: 'United States', isDefault: true,
    });
    assert.equal(created.status, 201);
    assert.equal(created.body.data.address.isDefault, true);
    const id = created.body.data.address._id;
    const updated = await request(app).put(`/api/auth/addresses/${id}`).set('Authorization', auth).send({ line1: '2 Demo Street' });
    assert.equal(updated.status, 200);
    assert.equal(updated.body.data.address.line1, '2 Demo Street');
    const removed = await request(app).delete(`/api/auth/addresses/${id}`).set('Authorization', auth);
    assert.equal(removed.status, 200);
    assert.equal(removed.body.data.addresses.length, 0);
  });

  it('serves catalog search, facets, autocomplete and detail', async () => {
    const list = await request(app).get('/api/products').query({ q: 'Headphones', sort: 'popular' });
    assert.equal(list.status, 200);
    assert.equal(list.body.data.items.length, 1);
    const facets = await request(app).get('/api/products/facets');
    assert.equal(facets.status, 200);
    assert.equal(facets.body.data.categories.length, 1);
    const ac = await request(app).get('/api/products/autocomplete').query({ q: 'Sonora' });
    assert.equal(ac.body.data.products.length, 1);
    const detail = await request(app).get(`/api/products/${product._id}`);
    assert.equal(detail.status, 200);
    assert.equal(detail.body.data.product.sku, 'TEST-SKU-01');
  });

  it('computes cart totals with coupons and enforces sandbox acknowledgement', async () => {
    const auth = `Bearer ${userToken}`;
    const add = await request(app).post('/api/cart/items').set('Authorization', auth).send({ productId: product._id, quantity: 2 });
    assert.equal(add.status, 200);
    assert.equal(add.body.data.subtotal, 399.98);
    const coupon = await request(app).post('/api/cart/coupon').set('Authorization', auth).send({ code: 'TEST10' });
    assert.equal(coupon.status, 200);
    assert.equal(coupon.body.data.discountAmount, 40);
    const address = { fullName: 'Test Customer', line1: '1 Demo Street', city: 'San Francisco', state: 'CA', postalCode: '94105', country: 'United States' };
    const denied = await request(app).post('/api/orders/checkout').set('Authorization', auth).send({ shippingAddress: address, paymentMethod: 'sandbox' });
    assert.equal(denied.status, 422);
    const ok = await request(app).post('/api/orders/checkout').set('Authorization', auth).send({ shippingAddress: address, paymentMethod: 'sandbox', sandboxAcknowledged: true });
    assert.equal(ok.status, 201);
    assert.equal(ok.body.data.order.status, 'pending');
    assert.equal(ok.body.data.order.paymentStatus, 'sandbox_authorized');
    assert.equal(ok.body.data.payment.mode, 'sandbox');
    orderId = ok.body.data.order._id;
    const mine = await request(app).get('/api/orders/mine').set('Authorization', auth);
    assert.equal(mine.body.data.items.length, 1);
    assert.equal((await request(app).get('/api/cart').set('Authorization', auth)).body.data.items.length, 0);
  });

  it('records wishlist, interaction and review feedback', async () => {
    const auth = `Bearer ${userToken}`;
    const wish = await request(app).post('/api/wishlist/toggle').set('Authorization', auth).send({ productId: product._id });
    assert.equal(wish.body.data.added, true);
    const track = await request(app).post('/api/interactions/track').set('Authorization', auth).send({ type: 'view', productId: product._id });
    assert.equal(track.body.data.tracked, true);
    const rev = await request(app).post('/api/reviews').set('Authorization', auth).send({ productId: product._id, rating: 5, title: 'Excellent sound', comment: 'Detailed review for automated testing.' });
    assert.equal(rev.status, 201);
    assert.equal(rev.body.data.verifiedPurchase, true);
    const prod = await request(app).get(`/api/products/${product._id}`);
    assert.equal(prod.body.data.product.ratingAverage, 5);
    const interactions = await ProductInteraction.countDocuments({ user: userId });
    assert.ok(interactions >= 2);
  });

  it('returns recommendation batches even when the ML service is offline', async () => {
    const res = await request(app).get('/api/recommendations/personalized').query({ limit: 4 }).set('Authorization', `Bearer ${userToken}`);
    assert.equal(res.status, 200);
    assert.ok(Array.isArray(res.body.data.items));
    assert.ok(res.body.data.source);
    assert.equal(typeof res.body.data.degraded, 'boolean');
  });

  it('handles notifications and admin operations', async () => {
    const auth = `Bearer ${userToken}`;
    const adm = `Bearer ${adminToken}`;
    const notes = await request(app).get('/api/').set('Authorization', auth);
    assert.equal(notes.status, 200);
    assert.ok(notes.body.data.items.length > 0);
    await request(app).post('/api/read-all').set('Authorization', auth);
    const prefs = await request(app).put('/api/preferences').set('Authorization', auth).send({ recommendationEmails: true });
    assert.equal(prefs.body.data.preferences.recommendationEmails, true);

    const dash = await request(app).get('/api/admin/dashboard').set('Authorization', adm);
    assert.equal(dash.status, 200);
    assert.ok(dash.body.data.kpis.totalOrders >= 1);
    const customers = await request(app).get('/api/admin/customers').set('Authorization', adm);
    assert.equal(customers.body.data.items.length, 1);
    const settings = await request(app).get('/api/admin/settings').set('Authorization', adm);
    assert.equal(settings.body.data.settings.tax.ratePercent, 8.25);
    const analytics = await request(app).get('/api/recommendations/admin/analytics').set('Authorization', adm);
    assert.equal(analytics.status, 200);
    assert.equal(typeof analytics.body.data.summary.totalInteractions, 'number');
    const order = await request(app).get(`/api/orders/admin/${orderId}`).set('Authorization', adm);
    assert.equal(order.status, 200);
    const status = await request(app).patch(`/api/orders/admin/${orderId}/status`).set('Authorization', adm).send({ status: 'shipped' });
    assert.equal(status.body.data.status, 'shipped');
  });
});
