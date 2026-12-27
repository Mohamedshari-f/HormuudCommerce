import { Router } from 'express';
import { requireAdmin } from '../middleware/auth.js';
import * as ctrl from '../controllers/catalogController.js';

const router = Router();
router.get('/', ctrl.getCategories);
router.post('/', ...requireAdmin, ctrl.createCategory);
router.put('/:id', ...requireAdmin, ctrl.updateCategory);
router.delete('/:id', ...requireAdmin, ctrl.deleteCategory);
export default router;
