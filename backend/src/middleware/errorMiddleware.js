/**
 * Handles requests to undefined routes with a 404 JSON error.
 */
export function notFound(req, res, next) {
  const error = new Error(`Route not found: ${req.method} ${req.originalUrl}`);
  error.statusCode = 404;
  next(error);
}

/**
 * Centralized Express error-handling middleware.
 */
export function errorHandler(err, req, res, next) {
  if (res.headersSent) {
    return next(err);
  }

  if (err?.type === 'entity.parse.failed') {
    return res.status(400).json({
      status: 'error',
      message: 'Invalid JSON payload.',
    });
  }

  if (err?.name === 'CastError') {
    return res.status(400).json({
      status: 'error',
      message: 'Invalid identifier format.',
    });
  }

  const statusCode =
    err?.statusCode ||
    err?.status ||
    (res.statusCode !== 200 ? res.statusCode : 500);

  if (statusCode >= 500) {
    console.error('Internal server error:', err?.message || err);
    return res.status(500).json({
      status: 'error',
      message: 'Internal server error.',
    });
  }

  return res.status(statusCode).json({
    status: 'error',
    message: err?.message || 'Request failed.',
  });
}
