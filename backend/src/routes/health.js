import { Router } from 'express';
import { config } from '../config.js';

export function createHealthRouter(pool, cfg = config) {
  const router = Router();

  // Liveness: the process is up. Do not fail this because of a transient DB outage.
  router.get('/health', (req, res) => {
    res.json({
      status: 'ok',
      service: cfg.serviceName,
      version: cfg.appVersion,
      uptimeSeconds: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
    });
  });

  // Readiness: can this replica actually serve database-backed requests?
  router.get('/ready', async (req, res) => {
    try {
      await pool.query('SELECT 1');
      res.json({ status: 'ready', checks: { database: 'up' } });
    } catch (error) {
      req.log?.warn({ err: error.message }, 'readiness check failed');
      res.status(503).json({ status: 'not_ready', checks: { database: 'down' } });
    }
  });

  return router;
}
