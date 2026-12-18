import { Router } from 'express';
import { createTaskController } from '../controllers/taskController.js';
import { createAuthMiddleware } from '../middleware/authMiddleware.js';

export function createTaskRouter({
  UserModel,
  TaskModel,
  isDbReady,
  isValidObjectId,
  jwtSecret,
} = {}) {
  const router = Router();
  const protect = createAuthMiddleware({ UserModel, isDbReady, jwtSecret });
  const {
    createTask,
    getTasks,
    getTaskStats,
    getTaskById,
    updateTask,
    deleteTask,
    completeTask,
    reopenTask,
  } = createTaskController({ TaskModel, isValidObjectId });

  router.use(protect);

  router.post('/', createTask);
  router.get('/', getTasks);
  router.get('/stats', getTaskStats);
  router.get('/:id', getTaskById);
  router.put('/:id', updateTask);
  router.delete('/:id', deleteTask);
  router.patch('/:id/complete', completeTask);
  router.patch('/:id/reopen', reopenTask);

  return router;
}

export default createTaskRouter();
