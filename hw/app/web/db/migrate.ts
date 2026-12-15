/** ใช้ web/db/schema.sql (รันซ้ำได้ ไม่ลบข้อมูล) · `npm run migrate` หรือ `tsx db/migrate.ts` */
import { promises as fs } from 'node:fs';
import path from 'node:path';
import type { Pool, PoolClient } from 'pg';

export function schemaPath(): string {
  return process.env.SCHEMA_SQL_PATH || path.join(process.cwd(), 'db', 'schema.sql');
}

export async function applySchema(db: Pool | PoolClient): Promise<void> {
  const sql = await fs.readFile(schemaPath(), 'utf8');
  // กัน 2 process migrate พร้อมกัน (เช่น web สองตัวตอนบูต)
  const c = 'release' in db ? (db as PoolClient) : await (db as Pool).connect();
  try {
    await c.query('SELECT pg_advisory_lock(1001)');
    try {
      await c.query(sql);
    } finally {
      await c.query('SELECT pg_advisory_unlock(1001)').catch(() => undefined);
    }
  } finally {
    if (!('release' in db)) (c as PoolClient).release();
  }
}

if (process.argv[1] && /migrate\.[tj]s$/.test(process.argv[1])) {
  void (async () => {
    const { pool, closePool } = await import('../lib/db');
    try {
      await applySchema(pool());
      console.log(JSON.stringify({ migrated: true }));
    } catch (e) {
      console.error('migrate failed:', e instanceof Error ? e.message : e);
      process.exitCode = 1;
    } finally {
      await closePool();
    }
  })();
}
