import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { ROLES } from '../config/constants.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { User } from '../models/index.js';

export function signToken(user) {
  return jwt.sign({ sub: user._id.toString(), role: user.role }, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn,
    issuer: 'aurora-commerce',
  });
}

function extractToken(req) {
  if (req.cookies?.[env.jwtCookieName]) return req.cookies[env.jwtCookieName];
  const header = req.headers.authorization || '';
  if (header.startsWith('Bearer ')) return header.slice(7).trim();
  return null;
}

export const authenticate = asyncHandler(async (req, res, next) => {
  const token = extractToken(req);
  if (!token) throw new ApiError(401, 'Please fadlan account samayso kadib wax dalbo');
  let decoded;
  try {
    decoded = jwt.verify(token, env.jwtSecret, { issuer: 'aurora-commerce' });
  } catch (err) {
    throw new ApiError(401, 'Invalid or expired session');
  }
  const user = await User.findById(decoded.sub);
  if (!user) throw new ApiError(401, 'Account no longer exists');
  if (!user.isActive) throw new ApiError(403, 'Account is deactivated');
  req.user = user;
  req.token = token;
  next();
});

export const optionalAuthenticate = asyncHandler(async (req, res, next) => {
  const token = extractToken(req);
  if (token) {
    try {
      const decoded = jwt.verify(token, env.jwtSecret, { issuer: 'aurora-commerce' });
      const user = await User.findById(decoded.sub);
      if (user?.isActive) req.user = user;
    } catch {
      req.user = null;
    }
  }
  next();
});

export const authorize = (...roles) => (req, res, next) => {
  if (!req.user) return next(new ApiError(401, 'Please fadlan account samayso kadib wax dalbo'));
  if (!roles.includes(req.user.role)) return next(new ApiError(403, 'Insufficient permissions'));
  next();
};

export const requireAdmin = [authenticate, authorize(ROLES.ADMIN)];

export const requireInternalKey = (req, res, next) => {
  const key = req.headers['x-internal-api-key'] || req.headers['x-api-key'];
  if (!key || key !== env.internalApiKey) return next(new ApiError(401, 'Invalid internal API key'));
  next();
};
