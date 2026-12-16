import { Pool, type PoolClient, type QueryResult, type QueryResultRow } from 'pg';
import { env } from './env';

/**
 * Singleton de conexión a PostgreSQL.
 * Garantiza una única instancia Pool para toda la aplicación.
 * Si PostgreSQL no está disponible, opera en modo demo (fallback en memoria).
 */
export class Database {
  private static instance: Database | null = null;

  private pool: Pool | null = null;
  private demo = false;
  private demoBanner = false;

  private constructor() {
    if (env.forceDemoMode) {
      this.demo = true;
    }
  }

  static getInstance(): Database {
    if (Database.instance === null) {
      Database.instance = new Database();
    }
    return Database.instance;
  }

  get isDemoMode(): boolean {
    return this.demo;
  }

  async init(): Promise<void> {
    if (this.demo) {
      this.logDemo();
      return;
    }
    this.pool = new Pool({
      host: env.pg.host,
      port: env.pg.port,
      database: env.pg.database,
      user: env.pg.user,
      password: env.pg.password,
      max: env.pg.max,
      connectionTimeoutMillis: 3000,
      idleTimeoutMillis: 30000,
    });
    try {
      const client = await this.pool.connect();
      client.release();
    } catch (err) {
      this.demo = true;
      await this.pool.end().catch(() => undefined);
      this.pool = null;
      this.logDemo(err);
    }
  }

  private logDemo(err?: unknown): void {
    if (this.demoBanner) return;
    this.demoBanner = true;
    const reason = err instanceof Error ? err.message : 'FORCE_DEMO_MODE=true';
    console.warn(`[db] PostgreSQL no disponible (${reason}). API en modo DEMO con datos en memoria.`);
  }

  async query<T extends QueryResultRow = QueryResultRow>(
    text: string,
    params: unknown[] = [],
  ): Promise<QueryResult<T>> {
    if (this.demo || this.pool === null) {
      throw new Error('PostgreSQL no disponible (modo demo). Use los endpoints de demo o levante la base de datos.');
    }
    return this.pool.query<T>(text, params as never[]);
  }

  /** Wrapper tipado para repositorios (normaliza rowCount null → 0). */
  asQueryable(): import('./types').Queryable {
    return {
      query: async (text: string, params: unknown[] = []) => {
        const res = await this.query(text, params);
        return { rows: res.rows as Record<string, unknown>[], rowCount: res.rowCount ?? 0 };
      },
    };
  }

  async connect(): Promise<PoolClient> {
    if (this.demo || this.pool === null) {
      throw new Error('PostgreSQL no disponible (modo demo). No se puede abrir transacción.');
    }
    return this.pool.connect();
  }

  async end(): Promise<void> {
    if (this.pool !== null) {
      await this.pool.end();
      this.pool = null;
    }
    Database.instance = null;
  }
}

export const db = Database.getInstance();
