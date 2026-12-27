import { Router } from 'express';
import { authenticate, requireAdmin } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';
import { objectIdParam } from '../validators/auth.js';
import { productValidator } from '../validators/commerce.js';
import { uploadProductImages } from '../middleware/upload.js';
import * as ctrl from '../controllers/catalogController.js';
import * as rec from '../controllers/recommendationController.js';
import { getFbt } from '../controllers/catalogController.js';

const router = Router();

router.get('/', ctrl.listProducts);
router.get('/facets', ctrl.getFacets);
router.get('/autocomplete', ctrl.autocomplete);
router.get('/home', ctrl.getHomeSections);
router.get('/admin', ...requireAdmin, ctrl.getAdminProducts);
router.post('/admin', ...requireAdmin, productValidator, validateRequest, ctrl.createProduct);
router.put('/admin/:id', ...requireAdmin, objectIdParam('id'), validateRequest, ctrl.updateProduct);
router.delete('/admin/:id', ...requireAdmin, objectIdParam('id'), validateRequest, ctrl.deleteProduct);
router.post('/admin/upload-images', ...requireAdmin, uploadProductImages, ctrl.uploadProductImages);
router.get('/:id/similar', rec.getSimilar);
router.get('/:id/fbt', getFbt);
router.get('/:id', ctrl.getProduct);

export default router;
