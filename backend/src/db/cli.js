import { config } from '../config.js';
import { createLogger } from '../logger.js';
import { createPool } from './pool.js';
import { resetAndSeed, runMigrations, seedIfEmpty } from './migrate.js';

const command = process.argv[2];
const logger = createLogger();
const pool = createPool(config, logger);

async function main() {
  switch (command) {
    case 'migrate':
      await runMigrations(pool, logger);
      break;
    case 'seed':
      await seedIfEmpty(pool, logger);
      break;
    case 'reset':
      await runMigrations(pool, logger);
      await resetAndSeed(pool, logger);
      break;
    default:
      console.error('Usage: node src/db/cli.js <migrate|seed|reset>');
      process.exitCode = 1;
      return;
  }
}

try {
  await main();
} catch (error) {
  logger.fatal({ err: error }, 'database command failed');
  process.exitCode = 1;
} finally {
  await pool.end();
}
