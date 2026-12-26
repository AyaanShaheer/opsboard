import os from 'node:os';
import { Router } from 'express';
import { config } from '../config.js';

export function createMetaRouter(pool, cfg = config) {
  const router = Router();

  router.get('/meta', async (req, res) => {
    const started = process.hrtime.bigint();
    let dbOk = true;
    let dbLatencyMs = null;

    try {
      await pool.query('SELECT 1');
      dbLatencyMs = Math.round(Number(process.hrtime.bigint() - started) / 1e4) / 100;
    } catch (error) {
      dbOk = false;
      req.log?.warn({ err: error.message }, 'database ping failed while building pod metadata');
    }

    res.json({
      service: cfg.serviceName,
      version: cfg.appVersion,
      environment: cfg.env,
      podName: process.env.HOSTNAME || os.hostname(),
      hostname: os.hostname(),
      nodeVersion: process.version,
      platform: `${os.platform()}/${os.arch()}`,
      region: process.env.APP_REGION || null,
      startedAt: new Date(Date.now() - process.uptime() * 1000).toISOString(),
      uptimeSeconds: Math.round(process.uptime()),
      dbOk,
      dbLatencyMs,
      timestamp: new Date().toISOString(),
    });
  });

  return router;
}
