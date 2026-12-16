import type { PoolClient, QueryResult, QueryResultRow } from 'pg';
import { db } from '../shared/db';
import type { Queryable } from '../shared/types';

/**
 * Unit of Work — garantiza ACID con BEGIN / COMMIT / ROLLBACK explícitos.
 * Todo el trabajo dentro de run() comparte la misma conexión y transacción.
 */
export class UnitOfWork {
  private readonly client: PoolClient;
  private finished = false;

  private constructor(client: PoolClient) {
    this.client = client;
  }

  static async create(): Promise<UnitOfWork> {
    const client = await db.connect();
    const uow = new UnitOfWork(client);
    await uow.client.query('BEGIN');
    return uow;
  }

  /** Ejecuta una unidad de trabajo y confirma o revierte según el resultado. */
  static async run<T>(fn: (uow: UnitOfWork) => Promise<T>): Promise<T> {
    const uow = await UnitOfWork.create();
    try {
      const result = await fn(uow);
      await uow.commit();
      return result;
    } catch (err) {
      await uow.rollback();
      throw err;
    } finally {
      uow.release();
    }
  }

  get tx(): Queryable {
    return {
      query: async (text: string, params: unknown[] = []) => {
        const res = await this.client.query(text, params as never[]);
        return { rows: res.rows as Record<string, unknown>[], rowCount: res.rowCount ?? 0 };
      },
    };
  }

  async query<T extends QueryResultRow = QueryResultRow>(
    text: string,
    params: unknown[] = [],
  ): Promise<QueryResult<T>> {
    return this.client.query<T>(text, params as never[]);
  }

  async commit(): Promise<void> {
    if (this.finished) return;
    await this.client.query('COMMIT');
    this.finished = true;
  }

  async rollback(): Promise<void> {
    if (this.finished) return;
    await this.client.query('ROLLBACK');
    this.finished = true;
  }

  release(): void {
    this.client.release();
    this.finished = true;
  }
}
