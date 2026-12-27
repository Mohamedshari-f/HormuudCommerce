import { Router } from 'express';
import { requireAdmin } from '../middleware/auth.js';
import * as ctrl from '../controllers/catalogController.js';

const router = Router();
router.get('/', ctrl.getBrands);
router.post('/', ...requireAdmin, ctrl.createBrand);
router.put('/:id', ...requireAdmin, ctrl.updateBrand);
router.delete('/:id', ...requireAdmin, ctrl.deleteBrand);
export default router;
