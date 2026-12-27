import { Router } from 'express';
import { authLimiter } from '../middleware/security.js';
import { authenticate, optionalAuthenticate } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';
import { registerValidator, loginValidator, changePasswordValidator, addressValidator, objectIdParam } from '../validators/auth.js';
import * as ctrl from '../controllers/authController.js';

const router = Router();

router.post('/register', authLimiter, registerValidator, validateRequest, ctrl.register);
router.post('/login', authLimiter, loginValidator, validateRequest, ctrl.login);
router.post('/admin-login', authLimiter, loginValidator, validateRequest, ctrl.adminLogin);
router.post('/forgot-password', authLimiter, ctrl.forgotPassword);
router.post('/reset-password', authLimiter, ctrl.resetPassword);
router.get('/me', authenticate, ctrl.me);
router.put('/profile', authenticate, ctrl.updateProfile);
router.put('/change-password', authenticate, changePasswordValidator, validateRequest, ctrl.changePassword);
router.get('/addresses', authenticate, ctrl.getAddresses);
router.post('/addresses', authenticate, addressValidator, validateRequest, ctrl.createAddress);
router.put('/addresses/:id', authenticate, objectIdParam('id'), addressValidator, validateRequest, ctrl.updateAddress);
router.delete('/addresses/:id', authenticate, objectIdParam('id'), validateRequest, ctrl.deleteAddress);
router.post('/logout', optionalAuthenticate, ctrl.logout);

export default router;
