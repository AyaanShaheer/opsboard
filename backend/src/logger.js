import pino from 'pino';
import { config } from './config.js';

export function createLogger(level = config.logLevel) {
  return pino({
    level,
    base: {
      service: config.serviceName,
      version: config.appVersion,
    },
    timestamp: pino.stdTimeFunctions.isoTime,
    formatters: {
      level(label) {
        return { level: label };
      },
    },
    redact: {
      paths: [
        'req.headers.authorization',
        'req.headers.cookie',
        'password',
        '*.password',
        'DATABASE_URL',
      ],
      censor: '[redacted]',
    },
  });
}
