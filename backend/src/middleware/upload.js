import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';
import { slugify } from '../utils/helpers.js';

const uploadDir = path.resolve(process.cwd(), 'uploads');
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => {
    const safeName = slugify(path.parse(file.originalname).name).slice(0, 60) || 'image';
    cb(null, `${Date.now()}-${req.user?._id || 'guest'}-${safeName}${path.extname(file.originalname).toLowerCase()}`);
  },
});

const allowedMime = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/avif']);

export const uploadImages = multer({
  storage,
  limits: { fileSize: env.maxUploadMb * 1024 * 1024, files: 8 },
  fileFilter: (req, file, cb) => {
    if (!allowedMime.has(file.mimetype)) {
      return cb(new ApiError(400, 'Only JPEG, PNG, WebP and AVIF images are allowed'));
    }
    cb(null, true);
  },
});

export const uploadSingleImage = uploadImages.single('image');
export const uploadProductImages = uploadImages.array('images', 8);
