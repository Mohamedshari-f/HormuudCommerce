import { Router } from 'express';
import { authenticate, requireAdmin } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';
import { objectIdParam } from '../validators/auth.js';
import { reviewValidator } from '../validators/commerce.js';
import * as ctrl from '../controllers/reviewController.js';

const router = Router();
router.get('/mine', authenticate, ctrl.getMyReviews);
router.delete('/mine/:id', authenticate, ctrl.deleteMyReview);
router.get('/admin', ...requireAdmin, ctrl.getAdminReviews);
router.patch('/admin/:id', ...requireAdmin, objectIdParam('id'), validateRequest, ctrl.moderateReview);
router.delete('/admin/:id', ...requireAdmin, objectIdParam('id'), validateRequest, ctrl.deleteReview);
router.get('/product/:productId', ctrl.getProductReviews);
router.post('/', authenticate, reviewValidator, validateRequest, ctrl.createReview);
export default router;
