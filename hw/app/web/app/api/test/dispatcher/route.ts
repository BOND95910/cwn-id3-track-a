// POST /api/test/dispatcher {"paused": true|false} → 200 {"paused": ...} (DESIGN §7 ส่วนที่ 3)
import { pool } from '@/lib/db';
import { apiError, json, readBody, serverError } from '@/lib/http';
import { testApiGuard } from '@/lib/test-api';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  const denied = testApiGuard(req);
  if (denied) return denied;
  try {
    const body = await readBody(req);
    if (!body || typeof body.paused !== 'boolean') {
      return apiError(400, 'BAD_REQUEST', 'body ต้องเป็น {"paused": true} หรือ {"paused": false}');
    }
    const r = await pool().query<{ paused: boolean }>(
      `INSERT INTO dispatcher_state (id, paused) VALUES (1, $1)
       ON CONFLICT (id) DO UPDATE SET paused = EXCLUDED.paused RETURNING paused`,
      [body.paused],
    );
    return json({ paused: r.rows[0].paused });
  } catch (e) {
    return serverError('test/dispatcher POST', e);
  }
}
