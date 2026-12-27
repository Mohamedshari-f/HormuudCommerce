import { Router } from 'express';
import { authenticate, requireAdmin } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';
import { objectIdParam } from '../validators/auth.js';
import * as ctrl from '../controllers/cartController.js';

const router = Router();
router.get('/', authenticate, ctrl.getCart);
router.post('/items', authenticate, ctrl.addToCart);
router.put('/items/:itemId', authenticate, ctrl.updateCartItem);
router.delete('/items/:itemId', authenticate, ctrl.removeCartItem);
router.delete('/', authenticate, ctrl.clearCart);
router.post('/coupon', authenticate, ctrl.applyCoupon);
router.delete('/coupon', authenticate, ctrl.removeCoupon);
export default router;
