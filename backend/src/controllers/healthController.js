import { getDatabaseStatus } from '../config/db.js';

/**
 * Returns the current health status of the backend API and database connection.
 */
export function getHealthStatus(req, res) {
  res.status(200).json({
    status: 'ok',
    message: 'Personal To-Do API is running',
    database: getDatabaseStatus(),
    timestamp: new Date().toISOString(),
  });
}
