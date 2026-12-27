import { Notification, User } from '../models/index.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ApiError } from '../utils/ApiError.js';
import { ok } from '../utils/response.js';

export const getNotifications = asyncHandler(async (req, res) => {
  const items = await Notification.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(50).lean();
  return ok(res, { items, unread: items.filter((i) => !i.isRead).length });
});

export const markRead = asyncHandler(async (req, res) => {
  await Notification.updateMany({ user: req.user._id, _id: req.params.id }, { isRead: true });
  return ok(res, { updated: true });
});

export const markAllRead = asyncHandler(async (req, res) => {
  await Notification.updateMany({ user: req.user._id, isRead: false }, { isRead: true });
  return ok(res, { updated: true });
});

export const deleteNotification = asyncHandler(async (req, res) => {
  const doc = await Notification.findOneAndDelete({ _id: req.params.id, user: req.user._id });
  if (!doc) throw new ApiError(404, 'Notification not found');
  return ok(res, { deleted: true });
});

export const updatePreferences = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id);
  user.preferences = { ...user.preferences, ...req.body };
  await user.save();
  return ok(res, { preferences: user.preferences });
});
