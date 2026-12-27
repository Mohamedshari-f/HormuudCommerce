import { Router } from 'express';
import { authenticate, requireAdmin } from '../middleware/auth.js';
import { trackLimiter } from '../middleware/security.js';
import * as ctrl from '../controllers/interactionController.js';

const router = Router();
router.post('/track', trackLimiter, ctrl.trackInteraction);
router.get('/recently-viewed', ctrl.getRecentlyViewed);
router.get('/mine', authenticate, ctrl.getMyInteractions);
router.get('/stats', ...requireAdmin, ctrl.getInteractionStats);
export default router;
