import { HttpError } from '../lib/errors.js';

const DB_UNAVAILABLE_CODES = new Set([
  'ECONNREFUSED',
  'ECONNRESET',
  'ETIMEDOUT',
  'ENOTFOUND',
  'EHOSTUNREACH',
  '57P01',
  '57P02',
  '57P03',
  '53300',
]);

function isDatabaseUnavailable(error) {
  if (DB_UNAVAILABLE_CODES.has(error.code)) return true;
  return typeof error.code === 'string' && error.code.startsWith('08');
}

export function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);

  let status = 500;
  let code = 'INTERNAL_ERROR';
  let message = 'An unexpected error occurred on the server';
  let details;

  if (error instanceof HttpError) {
    status = error.status;
    code = error.code;
    message = error.message;
    details = error.details;
  } else if (error.type === 'entity.parse.failed') {
    status = 400;
    code = 'INVALID_JSON';
    message = 'Request body must be valid JSON';
  } else if (error.type === 'entity.too.large') {
    status = 413;
    code = 'PAYLOAD_TOO_LARGE';
    message = 'Request body exceeds the 64kb limit';
  } else if (error.code === '23505') {
    status = 409;
    code = 'CONFLICT';
    message =
      error.constraint === 'projects_key_key'
        ? 'A project with this key already exists'
        : 'A resource with these details already exists';
  } else if (error.code === '23503') {
    status = 400;
    code = 'INVALID_REFERENCE';
    message = 'A referenced resource does not exist or is still in use';
  } else if (error.code === '22P02') {
    status = 400;
    code = 'INVALID_INPUT';
    message = 'One of the supplied values has an invalid format';
  } else if (isDatabaseUnavailable(error)) {
    status = 503;
    code = 'DATABASE_UNAVAILABLE';
    message = 'The database is temporarily unavailable. Please retry shortly.';
  }

  if (status >= 500) {
    req.log?.error({ err: error }, 'request failed with a server error');
  }

  const payload = {
    error: {
      code,
      message,
      ...(details ? { details } : {}),
      requestId: req.id,
    },
  };

  res.status(status).json(payload);
}
