import { body, param, query } from 'express-validator';

export const registerValidator = [
  body('name').trim().isLength({ min: 2, max: 80 }).withMessage('Name must be 2-80 characters'),
  body('email').isEmail().normalizeEmail().withMessage('Valid email required'),
  body('password')
    .isLength({ min: 8, max: 128 })
    .withMessage('Password must be at least 8 characters')
    .matches(/[A-Za-z]/).withMessage('Password must contain a letter')
    .matches(/\d/).withMessage('Password must contain a number'),
];

export const loginValidator = [
  body('email').isEmail().normalizeEmail().withMessage('Valid email required'),
  body('password').notEmpty().withMessage('Password required'),
];

export const changePasswordValidator = [
  body('currentPassword').notEmpty().withMessage('Current password required'),
  body('newPassword')
    .isLength({ min: 8, max: 128 })
    .withMessage('New password must be at least 8 characters')
    .matches(/[A-Za-z]/).withMessage('Password must contain a letter')
    .matches(/\d/).withMessage('Password must contain a number'),
];

export const addressValidator = [
  body('label').optional().isIn(['home', 'work', 'other']).withMessage('Invalid address label'),
  body('fullName').optional().trim().isLength({ min: 2, max: 80 }).withMessage('Recipient name must be 2-80 characters'),
  body('line1').optional().trim().isLength({ min: 3, max: 200 }).withMessage('Address line 1 must be 3-200 characters'),
  body('line2').optional().trim().isLength({ max: 200 }).withMessage('Address line 2 is too long'),
  body('city').optional().trim().isLength({ min: 2, max: 80 }).withMessage('City must be 2-80 characters'),
  body('state').optional().trim().isLength({ min: 2, max: 80 }).withMessage('State must be 2-80 characters'),
  body('postalCode').optional().trim().isLength({ min: 3, max: 20 }).withMessage('Postal code must be 3-20 characters'),
  body('country').optional().trim().isLength({ min: 2, max: 80 }).withMessage('Country must be 2-80 characters'),
  body('isDefault').optional().isBoolean().withMessage('Invalid default flag'),
];

export const objectIdParam = (field = 'id') =>
  param(field).isMongoId().withMessage(`Invalid ${field}`);

export const positiveIntQuery = (field, fallback) =>
  query(field).optional().isInt({ min: 1, max: 100 }).withMessage(`Invalid ${field}`).toInt();
