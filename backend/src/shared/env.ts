import dotenv from 'dotenv';

dotenv.config();

function bool(value: string | undefined, fallback: boolean): boolean {
  if (value === undefined || value === '') return fallback;
  return value.toLowerCase() === 'true';
}

function int(value: string | undefined, fallback: number): number {
  const parsed = value !== undefined ? Number.parseInt(value, 10) : NaN;
  return Number.isFinite(parsed) ? parsed : fallback;
}

export const env = {
  port: int(process.env.PORT, 3000),
  nodeEnv: process.env.NODE_ENV ?? 'development',
  isProduction: (process.env.NODE_ENV ?? 'development') === 'production',
  jwtSecret: process.env.JWT_SECRET ?? 'techsupply-dev-secret-change-in-production',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? '8h',
  forceDemoMode: bool(process.env.FORCE_DEMO_MODE, false),
  outbox: {
    pollIntervalMs: int(process.env.OUTBOX_POLL_INTERVAL_MS, 5000),
    batchSize: int(process.env.OUTBOX_BATCH_SIZE, 20),
  },
  pg: {
    host: process.env.PGHOST ?? 'localhost',
    port: int(process.env.PGPORT, 5432),
    database: process.env.PGDATABASE ?? 'erp_techsupply',
    user: process.env.PGUSER ?? 'postgres',
    password: process.env.PGPASSWORD ?? 'postgres',
    max: int(process.env.PG_POOL_MAX, 10),
  },
} as const;
