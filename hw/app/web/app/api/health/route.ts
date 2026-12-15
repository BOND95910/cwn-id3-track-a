// GET /api/health → 200 {"status":"ok"} when the web process and PostgreSQL answer · 503 otherwise (FR-11)
import { pool } from '@/lib/db';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    await pool().query('SELECT 1 FROM dispatcher_state WHERE id = 1');
    return Response.json({ status: 'ok' }, { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return Response.json({ status: 'starting' }, { status: 503, headers: { 'Cache-Control': 'no-store' } });
  }
}
