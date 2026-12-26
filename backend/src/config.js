import { readFileSync } from 'node:fs';

try {
  process.loadEnvFile();
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
}

const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));

function readInt(name, fallback) {
  const raw = process.env[name];
  if (raw === undefined || raw === '') return fallback;
  const value = Number.parseInt(raw, 10);
  if (!Number.isFinite(value)) throw new Error(`Environment variable ${name} must be an integer`);
  return value;
}

function readBool(name, fallback) {
  const raw = process.env[name];
  if (raw === undefined || raw === '') return fallback;
  return ['1', 'true', 'yes', 'on'].includes(raw.toLowerCase());
}

function readTrustProxy(raw) {
  if (!raw) return false;
  if (raw === 'true') return 1;
  if (raw === 'false') return false;
  const numeric = Number(raw);
  return Number.isFinite(numeric) ? numeric : raw;
}

export const config = Object.freeze({
  env: process.env.NODE_ENV ?? 'development',
  port: readInt('PORT', 4000),
  databaseUrl:
    process.env.DATABASE_URL ?? 'postgres://opsboard:opsboard_dev_password@localhost:5432/opsboard',
  dbPoolMax: readInt('DB_POOL_MAX', 10),
  dbConnectRetries: readInt('DB_CONNECT_RETRIES', 30),
  dbConnectDelayMs: readInt('DB_CONNECT_DELAY_MS', 2000),
  autoMigrate: readBool('AUTO_MIGRATE', true),
  autoSeed: readBool('AUTO_SEED', true),
  logLevel: process.env.LOG_LEVEL ?? 'info',
  corsOrigin: process.env.CORS_ORIGIN ?? '',
  trustProxy: readTrustProxy(process.env.TRUST_PROXY),
  shutdownTimeoutMs: readInt('SHUTDOWN_TIMEOUT_MS', 10000),
  appVersion: pkg.version,
  serviceName: pkg.name,
});

export const packageInfo = pkg;
