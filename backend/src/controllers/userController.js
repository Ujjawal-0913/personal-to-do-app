import User from '../models/User.js';
import {
  formatUserResponse,
  isValidEmail,
  sanitizeEmail,
  sanitizeText,
} from '../utils/authHelpers.js';

function validateProfilePayload(body) {
  const payload = body && typeof body === 'object' ? body : {};
  const hasName = Object.prototype.hasOwnProperty.call(payload, 'name');
  const hasEmail = Object.prototype.hasOwnProperty.call(payload, 'email');

  if (!hasName && !hasEmail) {
    return { error: 'Provide at least name or email to update.' };
  }

  const updates = {};

  if (hasName) {
    const name = sanitizeText(payload.name);
    if (!name || name.length < 2 || name.length > 100) {
      return { error: 'Name must be between 2 and 100 characters.' };
    }
    updates.name = name;
  }

  if (hasEmail) {
    const email = sanitizeEmail(payload.email);
    if (!email || !isValidEmail(email)) {
      return { error: 'Please provide a valid email address.' };
    }
    updates.email = email;
  }

  return { updates, error: null };
}

function validatePasswordPayload(body) {
  const payload = body && typeof body === 'object' ? body : {};
  const currentPassword =
    typeof payload.currentPassword === 'string' ? payload.currentPassword : '';
  const newPassword =
    typeof payload.newPassword === 'string' ? payload.newPassword : '';
  const hasConfirm = Object.prototype.hasOwnProperty.call(
    payload,
    'confirmNewPassword'
  );
  const confirmNewPassword =
    typeof payload.confirmNewPassword === 'string'
      ? payload.confirmNewPassword
      : '';

  if (!currentPassword || !newPassword) {
    return { error: 'Current password and new password are required.' };
  }

  if (!newPassword.trim()) {
    return { error: 'New password cannot be empty or spaces only.' };
  }

  if (newPassword.length < 6 || newPassword.length > 128) {
    return { error: 'New password must be between 6 and 128 characters long.' };
  }

  if (newPassword === currentPassword) {
    return {
      error: 'New password must be different from your current password.',
    };
  }

  if (hasConfirm && newPassword !== confirmNewPassword) {
    return { error: 'New password and confirmation do not match.' };
  }

  return { currentPassword, newPassword, error: null };
}

/**
 * Creates user profile and password management handlers scoped to req.user.id.
 */
export function createUserController({ UserModel = User } = {}) {
  async function getProfile(req, res, next) {
    try {
      const user = await UserModel.findById(req.user.id);
      if (!user) {
        return res.status(404).json({
          status: 'error',
          message: 'User not found.',
        });
      }

      return res.status(200).json({
        status: 'ok',
        user: formatUserResponse(user),
      });
    } catch (error) {
      return next(error);
    }
  }

  async function updateProfile(req, res, next) {
    try {
      const { updates, error } = validateProfilePayload(req.body);
      if (error) {
        return res.status(400).json({
          status: 'error',
          message: error,
        });
      }

      const user = await UserModel.findById(req.user.id);
      if (!user) {
        return res.status(404).json({
          status: 'error',
          message: 'User not found.',
        });
      }

      if (updates.email && updates.email !== user.email) {
        const existingUser = await UserModel.findOne({ email: updates.email });
        const existingId = existingUser
          ? (existingUser._id || existingUser.id).toString()
          : null;
        if (existingId && existingId !== req.user.id) {
          return res.status(409).json({
            status: 'error',
            message: 'An account with this email already exists.',
          });
        }
        user.email = updates.email;
      }

      if (updates.name !== undefined) {
        user.name = updates.name;
      }

      await user.save();

      return res.status(200).json({
        status: 'ok',
        message: 'Profile updated successfully.',
        user: formatUserResponse(user),
      });
    } catch (err) {
      if (err?.code === 11000) {
        return res.status(409).json({
          status: 'error',
          message: 'An account with this email already exists.',
        });
      }
      if (err?.name === 'ValidationError') {
        const firstMessage =
          Object.values(err.errors || {})[0]?.message || 'Invalid profile data.';
        return res.status(400).json({
          status: 'error',
          message: firstMessage,
        });
      }
      return next(err);
    }
  }

  async function changePassword(req, res, next) {
    try {
      const { currentPassword, newPassword, error } = validatePasswordPayload(
        req.body
      );
      if (error) {
        return res.status(400).json({
          status: 'error',
          message: error,
        });
      }

      const user = await UserModel.findById(req.user.id).select('+password');
      if (!user) {
        return res.status(404).json({
          status: 'error',
          message: 'User not found.',
        });
      }

      const isCurrentPasswordValid = await user.comparePassword(currentPassword);
      if (!isCurrentPasswordValid) {
        return res.status(401).json({
          status: 'error',
          message: 'Current password is incorrect.',
        });
      }

      user.password = newPassword;
      await user.save();

      return res.status(200).json({
        status: 'ok',
        message: 'Password updated successfully.',
      });
    } catch (err) {
      if (err?.name === 'ValidationError') {
        const firstMessage =
          Object.values(err.errors || {})[0]?.message || 'Invalid password.';
        return res.status(400).json({
          status: 'error',
          message: firstMessage,
        });
      }
      return next(err);
    }
  }

  return {
    getProfile,
    updateProfile,
    changePassword,
  };
}

const defaultController = createUserController();

export const { getProfile, updateProfile, changePassword } = defaultController;
