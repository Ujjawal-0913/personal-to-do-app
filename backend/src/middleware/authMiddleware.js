import mongoose from 'mongoose';
import User from '../models/User.js';
import { formatUserResponse, verifyToken } from '../utils/authHelpers.js';

/**
 * Creates JWT authentication middleware bound to a User model and readiness check.
 */
export function createAuthMiddleware({
  UserModel = User,
  isDbReady = () => mongoose.connection.readyState === 1,
  jwtSecret,
} = {}) {
  return async function protect(req, res, next) {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({
          status: 'error',
          message: 'Authentication required. Missing or invalid Authorization header.',
        });
      }

      const token = authHeader.slice(7).trim();
      if (!token) {
        return res.status(401).json({
          status: 'error',
          message: 'Authentication required. Token is missing.',
        });
      }

      let decoded;
      try {
        decoded = verifyToken(token, jwtSecret);
      } catch (err) {
        if (err.statusCode === 500) {
          return next(err);
        }
        return res.status(401).json({
          status: 'error',
          message: 'Invalid or expired authentication token.',
        });
      }

      if (!decoded?.userId) {
        return res.status(401).json({
          status: 'error',
          message: 'Invalid authentication token payload.',
        });
      }

      if (!isDbReady()) {
        return res.status(503).json({
          status: 'error',
          message: 'Database is not connected. Configure MONGODB_URI in backend/.env.',
        });
      }

      const user = await UserModel.findById(decoded.userId);
      if (!user) {
        return res.status(401).json({
          status: 'error',
          message: 'Authenticated user no longer exists.',
        });
      }

      req.user = formatUserResponse(user);
      return next();
    } catch (error) {
      return next(error);
    }
  };
}

export const protect = createAuthMiddleware();
