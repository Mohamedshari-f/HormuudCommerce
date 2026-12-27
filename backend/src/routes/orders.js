import { Router } from 'express';
import { authenticate, requireAdmin } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';
import { objectIdParam } from '../validators/auth.js';
import { checkoutValidator } from '../validators/commerce.js';
import * as ctrl from '../controllers/orderController.js';

const router = Router();

router.get('/payment-config', ctrl.getPaymentConfigController);
router.post('/checkout', authenticate, checkoutValidator, validateRequest, ctrl.checkout);
router.get('/mine', authenticate, ctrl.getMyOrders);
router.get('/track/:orderNumber', authenticate, ctrl.trackOrder);
router.get('/admin', ...requireAdmin, ctrl.getAdminOrders);
router.get('/admin/:id', ...requireAdmin, objectIdParam('id'), validateRequest, ctrl.getOrder);
router.patch('/admin/:id/status', ...requireAdmin, objectIdParam('id'), validateRequest, ctrl.updateOrderStatus);
router.post('/admin/:id/refund', ...requireAdmin, objectIdParam('id'), validateRequest, ctrl.refundOrder);
router.get('/:id/invoice', authenticate, objectIdParam('id'), validateRequest, ctrl.getInvoice);
router.get('/:id', authenticate, objectIdParam('id'), validateRequest, ctrl.getOrder);

export default router;
