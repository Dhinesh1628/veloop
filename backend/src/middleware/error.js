import { ApiError } from '../utils/helpers.js';

export function notFound(req, res) {
  res.status(404).json({ code: 'NOT_FOUND' });
}

// Sends error codes to the frontend, never stack traces or Mongo messages
export function errorHandler(err, req, res, _next) {
  if (err instanceof ApiError) {
    return res.status(err.status).json({ code: err.code, details: err.details });
  }
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ code: 'VALIDATION_ERROR' });
  }
  console.error(err);
  res.status(500).json({ code: 'SERVER_ERROR' });
}
