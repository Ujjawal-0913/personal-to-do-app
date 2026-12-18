import app from './app.js';
import { env } from './config/env.js';
import { connectDB } from './config/db.js';

async function startServer() {
  try {
    await connectDB();

    const server = app.listen(env.port, () => {
      console.log(`Server listening on http://localhost:${env.port}`);
    });

    server.on('error', (error) => {
      console.error(`HTTP server error: ${error.message}`);
      process.exit(1);
    });
  } catch {
    console.error('Application startup aborted due to database connection failure.');
    process.exit(1);
  }
}

startServer();
