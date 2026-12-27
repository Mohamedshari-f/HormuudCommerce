import { Router } from 'express';
import { optionalAuthenticate, requireAdmin } from '../middleware/auth.js';
import * as ctrl from '../controllers/marketingController.js';

const router = Router();
router.post('/newsletter', ctrl.subscribeNewsletter);
router.post('/coupons/validate', optionalAuthenticate, ctrl.validateCouponEndpoint);
router.get('/coupons', ...requireAdmin, ctrl.getCoupons);
router.post('/coupons', ...requireAdmin, ctrl.createCoupon);
router.put('/coupons/:id', ...requireAdmin, ctrl.updateCoupon);
router.delete('/coupons/:id', ...requireAdmin, ctrl.deleteCoupon);
router.get('/banners', ctrl.getBanners);
router.post('/banners', ...requireAdmin, ctrl.createBanner);
router.put('/banners/:id', ...requireAdmin, ctrl.updateBanner);
router.delete('/banners/:id', ...requireAdmin, ctrl.deleteBanner);
router.get('/newsletter', ...requireAdmin, ctrl.getNewsletterSubscribers);
router.delete('/newsletter/:id', ...requireAdmin, ctrl.deleteSubscriber);
router.get('/stats', ...requireAdmin, ctrl.getMarketingStats);
export default router;
