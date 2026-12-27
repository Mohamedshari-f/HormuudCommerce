import { Router } from 'express';
import { authenticate, requireAdmin } from '../middleware/auth.js';
import * as ctrl from '../controllers/recommendationController.js';

const router = Router();
router.get('/personalized', ctrl.getPersonalized);
router.get('/popular', ctrl.getPopular);
router.get('/trending', ctrl.getTrending);
router.get('/cold-start', ctrl.getColdStart);
router.post('/events', ctrl.logRecommendationEvent);
router.get('/history', authenticate, ctrl.getMyRecommendationHistory);
router.get('/admin/analytics', ...requireAdmin, ctrl.getRecommendationAnalytics);
router.get('/admin/evaluation', ...requireAdmin, ctrl.getMlEvaluation);
router.post('/admin/train', ...requireAdmin, ctrl.trainModel);
router.put('/admin/config', ...requireAdmin, ctrl.updateMlConfig);
export default router;
