export class HttpError extends Error {
  constructor(status, code, message, details) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function notFound(resource = 'Resource') {
  return new HttpError(404, 'NOT_FOUND', `${resource} not found`);
}

export function conflict(message, details) {
  return new HttpError(409, 'CONFLICT', message, details);
}
