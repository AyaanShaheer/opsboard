import { randomUUID } from 'node:crypto';
import compression from 'compression';
import express from 'express';
import helmet from 'helmet';
import pinoHttp from 'pino-http';
import { config as defaultConfig } from './config.js';
import { errorHandler } from './middleware/error.js';
import { HttpError } from './lib/errors.js';
import { createHealthRouter } from './routes/health.js';
import { createMetaRouter } from './routes/meta.js';
import { createProjectsRouter } from './routes/projects.js';
import { createTasksRouter } from './routes/tasks.js';
import { createWorkspaceRouter } from './routes/workspace.js';

function corsMiddleware(originSetting) {
  const allowed = originSetting
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean);
  const allowAny = allowed.includes('*');

  return (req, res, next) => {
    const origin = req.headers.origin;
    if (origin && (allowAny || allowed.includes(origin))) {
      res.setHeader('Access-Control-Allow-Origin', allowAny ? '*' : origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader(
        'Access-Control-Allow-Headers',
        'Content-Type, X-Actor-Name, X-Actor-Role, X-Request-ID',
      );
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE, OPTIONS');
    }
    if (req.method === 'OPTIONS') return res.status(204).end();
    return next();
  };
}

export function createApp({ pool, logger, config = defaultConfig }) {
  const app = express();

  app.disable('x-powered-by');
  if (config.trustProxy) app.set('trust proxy', config.trustProxy);

  app.use(
    pinoHttp({
      logger,
      genReqId(req, res) {
        const incoming = req.headers['x-request-id'];
        const id =
          typeof incoming === 'string' && incoming.trim()
            ? incoming.trim().slice(0, 80)
            : randomUUID();
        res.setHeader('x-request-id', id);
        return id;
      },
      customLogLevel(req, res, error) {
        if (error || res.statusCode >= 500) return 'error';
        if (res.statusCode >= 400) return 'warn';
        return 'info';
      },
      customSuccessMessage() {
        return 'request completed';
      },
      customErrorMessage() {
        return 'request failed';
      },
      autoLogging: {
        ignore: (req) => req.url === '/api/health',
      },
      serializers: {
        req(req) {
          return {
            id: req.id,
            method: req.method,
            url: req.url,
            remoteAddress: req.remoteAddress,
            userAgent: req.headers?.['user-agent'],
          };
        },
        res(res) {
          return { statusCode: res.statusCode };
        },
      },
    }),
  );

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'same-site' },
    }),
  );
  app.use(compression());
  app.use(express.json({ limit: '64kb' }));

  if (config.corsOrigin) {
    app.use(corsMiddleware(config.corsOrigin));
  }

  app.get('/', (req, res) => {
    res.json({
      service: config.serviceName,
      version: config.appVersion,
      message: 'OpsBoard API',
      health: '/api/health',
      readiness: '/api/ready',
    });
  });

  app.use('/api', createHealthRouter(pool, config));
  app.use('/api', createMetaRouter(pool, config));
  app.use('/api', createProjectsRouter(pool));
  app.use('/api', createTasksRouter(pool));
  app.use('/api', createWorkspaceRouter(pool));

  app.use('/api', (req, res, next) => {
    next(new HttpError(404, 'NOT_FOUND', `Route ${req.method} ${req.originalUrl} not found`));
  });

  app.use(errorHandler);

  return app;
}
