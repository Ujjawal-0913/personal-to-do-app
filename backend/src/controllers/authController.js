import mongoose from 'mongoose';
import User from '../models/User.js';
import {
  formatUserResponse,
  generateToken,
  isValidEmail,
  sanitizeEmail,
  sanitizeText,
} from '../utils/authHelpers.js';

function validateRegistrationInput({ name, email, password }) {
  if (!name || !email || !password) {
    return 'Name, email, and password are required.';
  }
  if (name.length < 2 || name.length > 100) {
    return 'Name must be between 2 and 100 characters.';
  }
  if (!isValidEmail(email)) {
    return 'Please provide a valid email address.';
  }
  if (!password.trim()) {
    return 'Password cannot be empty or spaces only.';
  }
  if (password.length < 6 || password.length > 128) {
    return 'Password must be between 6 and 128 characters long.';
  }
  return null;
}

function validateLoginInput({ email, password }) {
  if (!email || !password) {
    return 'Email and password are required.';
  }
  if (!isValidEmail(email)) {
    return 'Please provide a valid email address.';
  }
  return null;
}

/**
 * Creates authentication route handlers with injectable dependencies for testability.
 */
export function createAuthController({
  UserModel = User,
  isDbReady = () => mongoose.connection.readyState === 1,
  jwtSecret,
} = {}) {
  async function register(req, res, next) {
    try {
      const name = sanitizeText(req.body?.name);
      const email = sanitizeEmail(req.body?.email);
      const password = typeof req.body?.password === 'string' ? req.body.password : '';

      const validationError = validateRegistrationInput({ name, email, password });
      if (validationError) {
        return res.status(400).json({
          status: 'error',
          message: validationError,
        });
      }

      if (!isDbReady()) {
        return res.status(503).json({
          status: 'error',
          message: 'Database is not connected. Configure MONGODB_URI in backend/.env.',
        });
      }

      const existingUser = await UserModel.findOne({ email });
      if (existingUser) {
        return res.status(409).json({
          status: 'error',
          message: 'An account with this email already exists.',
        });
      }

      const user = await UserModel.create({ name, email, password });
      const token = generateToken(user._id || user.id, jwtSecret);

      return res.status(201).json({
        status: 'ok',
        message: 'User registered successfully.',
        token,
        user: formatUserResponse(user),
      });
    } catch (error) {
      if (error?.code === 11000) {
        return res.status(409).json({
          status: 'error',
          message: 'An account with this email already exists.',
        });
      }
      if (error?.name === 'ValidationError') {
        const firstMessage =
          Object.values(error.errors || {})[0]?.message || 'Invalid registration data.';
        return res.status(400).json({
          status: 'error',
          message: firstMessage,
        });
      }
      return next(error);
    }
  }

  async function login(req, res, next) {
    try {
      const email = sanitizeEmail(req.body?.email);
      const password = typeof req.body?.password === 'string' ? req.body.password : '';

      const validationError = validateLoginInput({ email, password });
      if (validationError) {
        return res.status(400).json({
          status: 'error',
          message: validationError,
        });
      }

      if (!isDbReady()) {
        return res.status(503).json({
          status: 'error',
          message: 'Database is not connected. Configure MONGODB_URI in backend/.env.',
        });
      }

      const user = await UserModel.findOne({ email }).select('+password');
      if (!user) {
        return res.status(401).json({
          status: 'error',
          message: 'Invalid email or password.',
        });
      }

      const isPasswordMatch = await user.comparePassword(password);
      if (!isPasswordMatch) {
        return res.status(401).json({
          status: 'error',
          message: 'Invalid email or password.',
        });
      }

      const token = generateToken(user._id || user.id, jwtSecret);

      return res.status(200).json({
        status: 'ok',
        message: 'Login successful.',
        token,
        user: formatUserResponse(user),
      });
    } catch (error) {
      return next(error);
    }
  }

  function logout(_req, res) {
    // JWTs are stateless; session termination happens by clearing the token on the client.
    return res.status(200).json({
      status: 'ok',
      message: 'Session ended on client. Please discard the stored authentication token.',
    });
  }

  function getCurrentUser(req, res) {
    return res.status(200).json({
      status: 'ok',
      user: req.user,
    });
  }

  return { register, login, logout, getCurrentUser };
}

const defaultController = createAuthController();

export const { register, login, logout, getCurrentUser } = defaultController;
