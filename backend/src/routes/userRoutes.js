import { Router } from 'express';
import { createUserController } from '../controllers/userController.js';
import { createAuthMiddleware } from '../middleware/authMiddleware.js';

export function createUserRouter({ UserModel, isDbReady, jwtSecret } = {}) {
  const router = Router();
  const protect = createAuthMiddleware({ UserModel, isDbReady, jwtSecret });
  const { getProfile, updateProfile, changePassword } = createUserController({
    UserModel,
  });

  router.use(protect);

  router.get('/profile', getProfile);
  router.put('/profile', updateProfile);
  router.patch('/change-password', changePassword);

  return router;
}

export default createUserRouter();
