import { Router } from 'express';
import { createAuthController } from '../controllers/authController.js';
import { createAuthMiddleware } from '../middleware/authMiddleware.js';

export function createAuthRouter({ UserModel, isDbReady, jwtSecret } = {}) {
  const router = Router();
  const { register, login, logout, getCurrentUser } = createAuthController({
    UserModel,
    isDbReady,
    jwtSecret,
  });
  const protect = createAuthMiddleware({ UserModel, isDbReady, jwtSecret });

  router.post('/register', register);
  router.post('/login', login);
  router.post('/logout', logout);
  router.get('/me', protect, getCurrentUser);

  return router;
}

export default createAuthRouter();
