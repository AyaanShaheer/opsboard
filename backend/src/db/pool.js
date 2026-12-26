import pg from 'pg';

const { Pool, types } = pg;

// Keep DATE columns as plain YYYY-MM-DD strings instead of local-midnight Date objects.
types.setTypeParser(1082, (value) => value);

export function createPool(config, logger) {
  const pool = new Pool({
    connectionString: config.databaseUrl,
    max: config.dbPoolMax,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 5_000,
    application_name: 'opsboard-api',
  });

  pool.on('error', (error) => {
    logger?.error({ err: error }, 'idle PostgreSQL client error');
  });

  return pool;
}

export async function withTransaction(pool, callback) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await callback(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    try {
      await client.query('ROLLBACK');
    } catch {
      // The connection may already be broken; preserve the original error.
    }
    throw error;
  } finally {
    client.release();
  }
}

export function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function waitForDatabase(pool, { retries, delayMs, logger }) {
  let lastError;
  for (let attempt = 1; attempt <= retries; attempt += 1) {
    try {
      await pool.query('SELECT 1');
      logger?.info({ attempt }, 'database connection established');
      return;
    } catch (error) {
      lastError = error;
      logger?.warn(
        { attempt, retries, err: error.message },
        'database not ready yet - retrying',
      );
      if (attempt < retries) await sleep(delayMs);
    }
  }
  throw lastError ?? new Error('Database did not become ready');
}
