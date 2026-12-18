import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function sanitizeText(value) {
  return typeof value === 'string' ? value.trim() : '';
}

export function sanitizeEmail(email) {
  return typeof email === 'string' ? email.trim().toLowerCase() : '';
}

export function isValidEmail(email) {
  return EMAIL_REGEX.test(email);
}

export function generateToken(userId, secret = env.jwtSecret) {
  if (!secret) {
    const error = new Error('JWT_SECRET is not configured on the server.');
    error.statusCode = 500;
    throw error;
  }

  return jwt.sign({ userId: userId.toString() }, secret, {
    expiresIn: '7d',
  });
}

export function verifyToken(token, secret = env.jwtSecret) {
  if (!secret) {
    const error = new Error('JWT_SECRET is not configured on the server.');
    error.statusCode = 500;
    throw error;
  }

  return jwt.verify(token, secret);
}

export function formatUserResponse(user) {
  return {
    id: (user._id || user.id).toString(),
    name: user.name,
    email: user.email,
    createdAt: user.createdAt,
  };
}
