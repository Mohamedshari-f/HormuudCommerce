import { Router } from 'express';
import { authenticate, requireAdmin } from '../middleware/auth.js';
import { objectIdParam } from '../validators/auth.js';
import { validateRequest } from '../middleware/validate.js';
import * as ctrl from '../controllers/notificationController.js';
import * as admin from '../controllers/adminController.js';
import { getSettingGroup } from '../services/settings.js';
import { ok } from '../utils/response.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();
router.get('/settings/public', asyncHandler(async (req, res) => {
  const store = await getSettingGroup('store');
  return ok(res, store || {});
}));
router.get('/', authenticate, ctrl.getNotifications);
router.post('/read-all', authenticate, ctrl.markAllRead);
router.patch('/:id/read', authenticate, ctrl.markRead);
router.delete('/:id', authenticate, ctrl.deleteNotification);
router.put('/preferences', authenticate, ctrl.updatePreferences);

router.get('/admin/dashboard', ...requireAdmin, admin.getDashboard);
router.get('/admin/customers', ...requireAdmin, admin.getCustomers);
router.get('/admin/customers/:id', ...requireAdmin, objectIdParam('id'), validateRequest, admin.getCustomerDetail);
router.patch('/admin/customers/:id/status', ...requireAdmin, objectIdParam('id'), validateRequest, admin.setCustomerStatus);
router.get('/admin/settings', ...requireAdmin, admin.getSettings);
router.put('/admin/settings', ...requireAdmin, admin.updateSettings);
router.get('/admin/profile', ...requireAdmin, admin.getAdminProfile);

export default router;
