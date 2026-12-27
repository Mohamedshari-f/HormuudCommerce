import crypto from 'crypto';
import { User, Address, Wishlist, Cart, Notification } from '../models/index.js';
import { signToken } from '../middleware/auth.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ok } from '../utils/response.js';
import { env } from '../config/env.js';
import { ROLES } from '../config/constants.js';
import { sendPasswordReset } from '../services/email.js';

function setAuthCookie(res, token) {
  res.cookie(env.jwtCookieName, token, {
    httpOnly: true,
    secure: env.nodeEnv === 'production',
    sameSite: env.nodeEnv === 'production' ? 'none' : 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/',
  });
}

export const register = asyncHandler(async (req, res) => {
  const { name, email, password, phone } = req.body;
  if (await User.exists({ email })) throw new ApiError(409, 'An account with this email already exists');
  const user = await User.create({ name, email, password, phone, role: ROLES.CUSTOMER });
  await Promise.all([
    Wishlist.create({ user: user._id }),
    Cart.create({ user: user._id, items: [] }),
    Notification.create({
      user: user._id,
      type: 'system',
      title: 'Welcome to Aurora Commerce',
      message: 'Your account is ready. Explore AI-powered recommendations tailored to your interests.',
      link: '/account',
    }),
  ]);
  const token = signToken(user);
  setAuthCookie(res, token);
  return ok(res, { user, token }, 201);
});

export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ email }).select('+password');
  if (!user || !(await user.comparePassword(password))) {
    throw new ApiError(401, 'Invalid email or password');
  }
  if (!user.isActive) throw new ApiError(403, 'This account has been deactivated');
  user.lastLoginAt = new Date();
  await user.save({ validateBeforeSave: false });
  const token = signToken(user);
  setAuthCookie(res, token);
  return ok(res, { user, token });
});

export const adminLogin = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ email }).select('+password');
  if (!user || user.role !== ROLES.ADMIN || !(await user.comparePassword(password))) {
    throw new ApiError(401, 'Invalid administrator credentials');
  }
  if (!user.isActive) throw new ApiError(403, 'Administrator account is deactivated');
  user.lastLoginAt = new Date();
  await user.save({ validateBeforeSave: false });
  const token = signToken(user);
  setAuthCookie(res, token);
  return ok(res, { user, token });
});

export const me = asyncHandler(async (req, res) => {
  const addresses = await Address.find({ user: req.user._id }).sort({ isDefault: -1, createdAt: -1 });
  return ok(res, { user: req.user, addresses });
});

export const logout = asyncHandler(async (req, res) => {
  res.clearCookie(env.jwtCookieName, { path: '/' });
  return ok(res, { loggedOut: true });
});

export const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  const user = await User.findById(req.user._id).select('+password');
  if (!(await user.comparePassword(currentPassword))) {
    throw new ApiError(400, 'Current password is incorrect');
  }
  if (await user.comparePassword(newPassword)) {
    throw new ApiError(400, 'New password must be different from current password');
  }
  user.password = newPassword;
  await user.save();
  return ok(res, { updated: true });
});

export const forgotPassword = asyncHandler(async (req, res) => {
  const { email } = req.body;
  const user = await User.findOne({ email });
  if (!user) return ok(res, { message: 'If an account exists, a reset link has been sent' });
  const token = crypto.randomBytes(32).toString('hex');
  const hashed = crypto.createHash('sha256').update(token).digest('hex');
  user.passwordResetToken = hashed;
  user.passwordResetExpires = Date.now() + 60 * 60 * 1000;
  await user.save({ validateBeforeSave: false });
  const resetUrl = `${env.clientUrl}/reset-password?token=${token}&email=${encodeURIComponent(email)}`;
  const delivery = await sendPasswordReset(user, resetUrl);
  return ok(res, { message: 'If an account exists, a reset link has been sent', delivery });
});

export const resetPassword = asyncHandler(async (req, res) => {
  const { email, token, password } = req.body;
  const hashed = crypto.createHash('sha256').update(String(token || '')).digest('hex');
  const user = await User.findOne({ email }).select('+password +passwordResetToken +passwordResetExpires');
  if (!user || !user.passwordResetToken || user.passwordResetToken !== hashed || user.passwordResetExpires < Date.now()) {
    throw new ApiError(400, 'Invalid or expired reset token');
  }
  user.password = password;
  user.passwordResetToken = undefined;
  user.passwordResetExpires = undefined;
  await user.save();
  return ok(res, { updated: true });
});

export const updateProfile = asyncHandler(async (req, res) => {
  const allowed = ['name', 'phone', 'avatar', 'preferences'];
  const updates = {};
  for (const key of allowed) {
    if (req.body[key] !== undefined) updates[key] = req.body[key];
  }
  const user = await User.findByIdAndUpdate(req.user._id, updates, { new: true, runValidators: true });
  return ok(res, { user });
});

const listAddresses = (userId) => Address.find({ user: userId }).sort({ isDefault: -1, createdAt: -1 });

export const getAddresses = asyncHandler(async (req, res) => {
  return ok(res, { addresses: await listAddresses(req.user._id) });
});

export const createAddress = asyncHandler(async (req, res) => {
  const { label, fullName, line1, line2, city, state, postalCode, country, phone, isDefault } = req.body;
  for (const field of ['fullName', 'line1', 'city', 'state', 'postalCode', 'country']) {
    if (!req.body[field]) throw new ApiError(422, `${field} is required`);
  }
  const existing = await Address.countDocuments({ user: req.user._id });
  const makeDefault = Boolean(isDefault) || existing === 0;
  if (makeDefault) await Address.updateMany({ user: req.user._id }, { isDefault: false });
  const address = await Address.create({
    user: req.user._id, label: label || 'home', fullName, line1, line2: line2 || '', city, state, postalCode,
    country, phone: phone || '', isDefault: makeDefault,
  });
  return ok(res, { address, addresses: await listAddresses(req.user._id) }, 201);
});

export const updateAddress = asyncHandler(async (req, res) => {
  const address = await Address.findOne({ _id: req.params.id, user: req.user._id });
  if (!address) throw new ApiError(404, 'Address not found');
  const allowed = ['label', 'fullName', 'line1', 'line2', 'city', 'state', 'postalCode', 'country', 'phone', 'isDefault'];
  for (const key of allowed) {
    if (req.body[key] !== undefined) address[key] = req.body[key];
  }
  if (req.body.isDefault === true) await Address.updateMany({ user: req.user._id, _id: { $ne: address._id } }, { isDefault: false });
  await address.save();
  return ok(res, { address, addresses: await listAddresses(req.user._id) });
});

export const deleteAddress = asyncHandler(async (req, res) => {
  const address = await Address.findOneAndDelete({ _id: req.params.id, user: req.user._id });
  if (!address) throw new ApiError(404, 'Address not found');
  if (address.isDefault) {
    const next = await Address.findOne({ user: req.user._id }).sort({ createdAt: -1 });
    if (next) { next.isDefault = true; await next.save({ validateBeforeSave: false }); }
  }
  return ok(res, { deleted: true, addresses: await listAddresses(req.user._id) });
});
