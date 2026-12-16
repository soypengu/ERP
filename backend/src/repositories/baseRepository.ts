import type { Queryable } from '../shared/types';

/** Utilidades compartidas para repositorios (DAO). */
export abstract class BaseRepository {
  protected readonly db: Queryable;

  constructor(db: Queryable) {
    this.db = db;
  }

  protected async findAll<T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T[]> {
    const res = await this.db.query(sql, params);
    return res.rows as T[];
  }

  protected async findOne<T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T | null> {
    const res = await this.db.query(sql, params);
    return (res.rows[0] as T | undefined) ?? null;
  }

  protected async count(sql: string, params: unknown[] = []): Promise<number> {
    const res = await this.db.query(sql, params);
    return Number((res.rows[0] as { total?: string } | undefined)?.total ?? 0);
  }

  protected offset(page: number, limit: number): number {
    return (Math.max(1, page) - 1) * Math.max(1, limit);
  }
}

export function mapNumber(value: unknown): number {
  if (value === null || value === undefined) return 0;
  return Number(value);
}
