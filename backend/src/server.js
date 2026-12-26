import { createApp } from './app.js';
import { config } from './config.js';
import { createLogger } from './logger.js';
import { createPool, waitForDatabase } from './db/pool.js';
import { runMigrations, seedIfEmpty } from './db/migrate.js';

const logger = createLogger();
let pool;
let server;
let shuttingDown = false;

async function main() {
  logger.info(
    { env: config.env, port: config.port, version: config.appVersion },
    'starting OpsBoard API',
  );

  pool = createPool(config, logger);

  await waitForDatabase(pool, {
    retries: config.dbConnectRetries,
    delayMs: config.dbConnectDelayMs,
    logger,
  });

  if (config.autoMigrate) await runMigrations(pool, logger);
  if (config.autoSeed) await seedIfEmpty(pool, logger);

  const app = createApp({ pool, logger, config });

  server = app.listen(config.port, '0.0.0.0', () => {
    logger.info({ port: config.port }, 'OpsBoard API listening');
  });

  // Keep idle keep-alive sockets healthy behind AWS load balancers.
  server.keepAliveTimeout = 65_000;
  server.headersTimeout = 66_000;

  const shutdown = async (signal) => {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info({ signal }, 'graceful shutdown started');

    const forceExit = setTimeout(() => {
      logger.error('graceful shutdown timed out - forcing exit');
      process.exit(1);
    }, config.shutdownTimeoutMs);
    forceExit.unref();

    server.close(async (error) => {
      try {
        await pool.end();
      } catch (poolError) {
        logger.error({ err: poolError }, 'error closing database pool');
      }
      if (error) {
        logger.error({ err: error }, 'error closing HTTP server');
        process.exit(1);
      }
      logger.info('graceful shutdown complete');
      process.exit(0);
    });

    // Do not keep idle keep-alive connections open while draining.
    server.closeIdleConnections?.();
  };

  process.on('SIGTERM', () => void shutdown('SIGTERM'));
  process.on('SIGINT', () => void shutdown('SIGINT'));

  process.on('unhandledRejection', (reason) => {
    logger.error({ err: reason }, 'unhandled promise rejection');
  });
  process.on('uncaughtException', (error) => {
    logger.fatal({ err: error }, 'uncaught exception - exiting');
    process.exit(1);
  });
}

main().catch((error) => {
  logger.fatal({ err: error }, 'fatal error during startup');
  if (pool) {
    pool.end().catch(() => {});
  }
  process.exit(1);
});
