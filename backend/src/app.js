import express from 'express';
import cors from 'cors';
import { env } from './config/env.js';
import healthRoutes from './routes/healthRoutes.js';
import { createAuthRouter } from './routes/authRoutes.js';
import { createTaskRouter } from './routes/taskRoutes.js';
import { createUserRouter } from './routes/userRoutes.js';
import { errorHandler, notFound } from './middleware/errorMiddleware.js';

export function createApp({ authRouter, taskRouter, userRouter } = {}) {
  const app = express();

  app.disable('x-powered-by');
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'no-referrer');
    next();
  });

  app.use(
    cors({
      origin: env.clientUrl,
    })
  );
  app.use(express.json({ limit: '100kb' }));

  app.use('/api/health', healthRoutes);
  app.use('/api/auth', authRouter || createAuthRouter());
  app.use('/api/tasks', taskRouter || createTaskRouter());
  app.use('/api/users', userRouter || createUserRouter());

  app.use(notFound);
  app.use(errorHandler);

  return app;
}

const app = createApp();

export default app;
