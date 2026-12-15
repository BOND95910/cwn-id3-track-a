// POST /api/test/reset — clear items · batches · overrides · upstream_stats + uploaded files, keep accounts,
// dispatcher: paused=false · consecutive_urgent=0 · next_seq=0 → 200 {"ok":true} (DESIGN §7 ส่วนที่ 3)
import { pool } from '@/lib/db';
import { json, serverError } from '@/lib/http';
import { testApiGuard } from '@/lib/test-api';
import { clearUploads } from '@/lib/uploads';
import { resetData } from '@/db/seed';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  const denied = testApiGuard(req);
  if (denied) return denied;
  try {
    const c = await pool().connect();
    try {
      await c.query('BEGIN');
      await c.query('SELECT pg_advisory_xact_lock(1006)'); // no submit in the middle of a reset
      await resetData(c);
      await c.query('COMMIT');
    } catch (e) {
      await c.query('ROLLBACK').catch(() => undefined);
      throw e;
    } finally {
      c.release();
    }
    await clearUploads();
    return json({ ok: true });
  } catch (e) {
    return serverError('test/reset POST', e);
  }
}
