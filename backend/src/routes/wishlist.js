import { Router } from 'express';
import { authenticate } from '../middleware/auth.js';
import * as ctrl from '../controllers/wishlistController.js';

const router = Router();
router.use(authenticate);
router.get('/', ctrl.getWishlist);
router.post('/toggle', ctrl.toggleWishlist);
router.delete('/:productId', ctrl.removeFromWishlist);
export default router;
