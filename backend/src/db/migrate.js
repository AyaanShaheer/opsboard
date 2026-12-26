import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const MIGRATIONS_DIR = fileURLToPath(new URL('./migrations', import.meta.url));
const SEED_FILE = fileURLToPath(new URL('./seed.sql', import.meta.url));

// Arbitrary, fixed application-level advisory lock keys.
const MIGRATION_LOCK = 771_122_331;
const SEED_LOCK = 771_122_332;

const silentLogger = { info() {}, warn() {}, error() {} };

async function withAdvisoryLock(pool, lockKey, callback) {
  const client = await pool.connect();
  let locked = false;
  try {
    await client.query('SELECT pg_advisory_lock($1)', [lockKey]);
    locked = true;
    return await callback(client);
  } finally {
    if (locked) {
      try {
        await client.query('SELECT pg_advisory_unlock($1)', [lockKey]);
      } catch {
        // Connection may be gone; releasing the client returns it to the pool.
      }
    }
    client.release();
  }
}

/**
 * Applies every unapplied SQL migration in filename order.
 * The advisory lock makes this safe when several replicas boot at the same time.
 */
export async function runMigrations(pool, logger = silentLogger) {
  return withAdvisoryLock(pool, MIGRATION_LOCK, async (client) => {
    await client.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        name text PRIMARY KEY,
        applied_at timestamptz NOT NULL DEFAULT now()
      )
    `);

    const files = (await readdir(MIGRATIONS_DIR)).filter((file) => file.endsWith('.sql')).sort();
    let appliedCount = 0;

    for (const file of files) {
      const alreadyApplied = await client.query('SELECT 1 FROM schema_migrations WHERE name = $1', [file]);
      if (alreadyApplied.rowCount > 0) continue;

      const sql = await readFile(join(MIGRATIONS_DIR, file), 'utf8');
      await client.query('BEGIN');
      try {
        await client.query(sql);
        await client.query('INSERT INTO schema_migrations (name) VALUES ($1)', [file]);
        await client.query('COMMIT');
        appliedCount += 1;
        logger.info({ migration: file }, 'migration applied');
      } catch (error) {
        await client.query('ROLLBACK');
        logger.error({ migration: file, err: error.message }, 'migration failed - rolled back');
        throw error;
      }
    }

    logger.info({ appliedCount, total: files.length }, 'migrations up to date');
    return appliedCount;
  });
}

async function insertSeed(client) {
  const sql = await readFile(SEED_FILE, 'utf8');
  await client.query('BEGIN');
  try {
    await client.query(sql);
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  }
}

/**
 * Seeds the workspace only when it is empty, so restarts never duplicate data.
 */
export async function seedIfEmpty(pool, logger = silentLogger) {
  return withAdvisoryLock(pool, SEED_LOCK, async (client) => {
    const { rows } = await client.query('SELECT COUNT(*)::int AS count FROM projects');
    if (rows[0].count > 0) {
      logger.info({ projects: rows[0].count }, 'seed skipped - workspace already has data');
      return false;
    }
    await insertSeed(client);
    logger.info('demo workspace seeded');
    return true;
  });
}

/**
 * Destructive helper for local development and integration tests.
 */
export async function resetAndSeed(pool, logger = silentLogger) {
  return withAdvisoryLock(pool, SEED_LOCK, async (client) => {
    await client.query('BEGIN');
    try {
      await client.query('TRUNCATE activity_logs, task_comments, tasks, projects, members RESTART IDENTITY CASCADE');
      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    }
    await insertSeed(client);
    logger.info('workspace reset and reseeded');
    return true;
  });
}
