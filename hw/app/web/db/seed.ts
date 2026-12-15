/**
 * seed หน่วยงาน U1/U2 + บัญชีทดสอบ (DESIGN §7 ส่วนที่ 2 · รหัสผ่าน Hw-test-pass) · รันซ้ำได้ (upsert)
 *   tsx db/seed.ts            → migrate + seed (คงข้อมูลอื่น)
 *   resetData()               → ล้าง items·batches·overrides·upstream_stats และ reset dispatcher_state
 *                               (ใช้โดย POST /api/test/reset · คงบัญชีผู้ใช้) · ไฟล์อัปโหลดลบโดยผู้เรียก
 */
import { hash } from '@node-rs/argon2';
import type { Pool, PoolClient } from 'pg';
import { applySchema } from './migrate';

export const TEST_PASSWORD = 'Hw-test-pass';

export const SEED_UNITS = [
  { code: 'U1', name: 'เขตขายเหนือ' },
  { code: 'U2', name: 'เขตขายใต้' },
] as const;

export const SEED_USERS = [
  { username: 'staff1', role: 'staff', unit_code: 'U1' },
  { username: 'staff2', role: 'staff', unit_code: 'U2' },
  { username: 'reviewer1', role: 'reviewer', unit_code: null },
  { username: 'admin1', role: 'admin', unit_code: null },
] as const;

type Db = Pool | PoolClient;

export async function seedAccounts(db: Db): Promise<void> {
  for (const u of SEED_UNITS) {
    await db.query(
      `INSERT INTO units (code, name) VALUES ($1, $2)
       ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name`,
      [u.code, u.name],
    );
  }
  const passwordHash = await hash(TEST_PASSWORD);
  for (const u of SEED_USERS) {
    await db.query(
      `INSERT INTO users (username, password_hash, role, unit_code) VALUES ($1, $2, $3, $4)
       ON CONFLICT (username) DO UPDATE
         SET password_hash = EXCLUDED.password_hash, role = EXCLUDED.role, unit_code = EXCLUDED.unit_code`,
      [u.username, passwordHash, u.role, u.unit_code],
    );
  }
}

/** ล้างข้อมูลงาน คงบัญชีผู้ใช้/หน่วยงาน · reset dispatcher_state และ sequence */
export async function resetData(db: Db): Promise<void> {
  // same lock order as the dispatcher claim (dispatcher_state row → items) so TRUNCATE cannot deadlock with a claim
  await db.query('SELECT 1 FROM dispatcher_state WHERE id = 1 FOR UPDATE');
  await db.query('TRUNCATE overrides, items, batches, upstream_stats');
  await db.query('ALTER SEQUENCE items_enqueue_order_seq RESTART WITH 1');
  await db.query(
    `INSERT INTO dispatcher_state (id, paused, consecutive_urgent, next_seq) VALUES (1, false, 0, 0)
     ON CONFLICT (id) DO UPDATE SET paused = false, consecutive_urgent = 0, next_seq = 0`,
  );
}

export async function migrateAndSeed(db: Pool): Promise<void> {
  await applySchema(db);
  await seedAccounts(db);
}

if (process.argv[1] && /seed\.[tj]s$/.test(process.argv[1])) {
  void (async () => {
    const { pool, closePool } = await import('../lib/db');
    try {
      await migrateAndSeed(pool());
      console.log(JSON.stringify({ seeded: true, units: SEED_UNITS.length, users: SEED_USERS.length }));
    } catch (e) {
      console.error('seed failed:', e instanceof Error ? e.message : e);
      process.exitCode = 1;
    } finally {
      await closePool();
    }
  })();
}
