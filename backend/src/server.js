import { createApp } from './app.js';
import { connectDatabase } from './config/db.js';
import { env } from './config/env.js';
import { seedDefaultSettings } from './services/settings.js';

async function start() {
  await connectDatabase();
  await seedDefaultSettings();
  const app = createApp();
  app.listen(env.port, () => {
    console.info(`Aurora Commerce API listening on http://localhost:${env.port} (${env.nodeEnv}, payment=${env.paymentMode})`);
    if (env.paymentMode !== 'sandbox' && !env.stripeSecretKey) {
      console.warn('WARNING: payment mode is not sandbox but STRIPE_SECRET_KEY is not configured');
    }
  });
}

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
