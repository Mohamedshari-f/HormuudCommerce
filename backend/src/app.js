import express from 'express';
import path from 'path';
import morgan from 'morgan';
import { securityMiddleware, apiLimiter } from './middleware/security.js';
import { notFoundHandler, errorHandler } from './middleware/error.js';
import { env } from './config/env.js';
import authRoutes from './routes/auth.js';
import productRoutes from './routes/products.js';
import categoryRoutes from './routes/categories.js';
import brandRoutes from './routes/brands.js';
import cartRoutes from './routes/cart.js';
import wishlistRoutes from './routes/wishlist.js';
import orderRoutes from './routes/orders.js';
import reviewRoutes from './routes/reviews.js';
import marketingRoutes from './routes/marketing.js';
import interactionRoutes from './routes/interactions.js';
import recommendationRoutes from './routes/recommendations.js';
import notificationRoutes from './routes/notifications.js';

export function createApp() {
  const app = express();
  securityMiddleware(app);
  if (env.nodeEnv !== 'test') app.use(morgan('dev'));

  app.use('/uploads', express.static(path.resolve(process.cwd(), 'uploads')));
  app.get('/api/health', (req, res) => res.json({
    success: true,
    service: 'aurora-commerce-api',
    status: 'ok',
    paymentMode: env.paymentMode,
    timestamp: new Date().toISOString(),
  }));

  app.use('/api', apiLimiter);
  app.use('/api/auth', authRoutes);
  app.use('/api/products', productRoutes);
  app.use('/api/categories', categoryRoutes);
  app.use('/api/brands', brandRoutes);
  app.use('/api/cart', cartRoutes);
  app.use('/api/wishlist', wishlistRoutes);
  app.use('/api/orders', orderRoutes);
  app.use('/api/reviews', reviewRoutes);
  app.use('/api/marketing', marketingRoutes);
  app.use('/api/interactions', interactionRoutes);
  app.use('/api/recommendations', recommendationRoutes);
  app.use('/api', notificationRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
