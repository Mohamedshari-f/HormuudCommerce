import { body } from 'express-validator';

export const productValidator = [
  body('name').trim().isLength({ min: 2, max: 160 }).withMessage('Product name is required'),
  body('sku').trim().isLength({ min: 2, max: 60 }).withMessage('SKU is required'),
  body('description').trim().isLength({ min: 10, max: 5000 }).withMessage('Description must be at least 10 chars'),
  body('category').isMongoId().withMessage('Valid category required'),
  body('brand').isMongoId().withMessage('Valid brand required'),
  body('price').isFloat({ min: 0 }).withMessage('Price must be >= 0'),
  body('stock').isInt({ min: 0 }).withMessage('Stock must be >= 0'),
  body('images').isArray({ min: 1 }).withMessage('At least one image is required'),
  body('images.*').isString().notEmpty().withMessage('Image URL required'),
];

export const reviewValidator = [
  body('rating').isInt({ min: 1, max: 5 }).withMessage('Rating must be 1-5'),
  body('title').trim().isLength({ min: 3, max: 120 }).withMessage('Title required'),
  body('comment').trim().isLength({ min: 10, max: 2000 }).withMessage('Comment must be at least 10 chars'),
];

export const checkoutValidator = [
  body('shippingAddress.fullName').trim().notEmpty().withMessage('Recipient name required'),
  body('shippingAddress.line1').trim().notEmpty().withMessage('Address line required'),
  body('shippingAddress.city').trim().notEmpty().withMessage('City required'),
  body('shippingAddress.state').trim().notEmpty().withMessage('State required'),
  body('shippingAddress.postalCode').trim().notEmpty().withMessage('Postal code required'),
  body('shippingAddress.country').trim().notEmpty().withMessage('Country required'),
  body('shippingMethod').optional().isIn(['standard', 'express', 'overnight']),
  body('paymentMethod').isIn(['sandbox', 'card']).withMessage('Valid payment method required'),
  body('sandboxAcknowledged')
    .custom((value, { req }) => {
      if (req.body.paymentMethod === 'sandbox' && value !== true) {
        throw new Error('You must acknowledge sandbox/demo payment mode');
      }
      return true;
    }),
];
