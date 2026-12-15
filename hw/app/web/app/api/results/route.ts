// GET /api/results[?status=ALERT] — staff: own unit only · reviewer: every unit · admin: 403 (FR-06 · G12)
import type { NextRequest } from 'next/server';
import { requirePermission, unitScope } from '@/lib/auth';
import { apiError, json, serverError } from '@/lib/http';
import { RESULT_FILTERS, listResults } from '@/lib/results';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const a = await requirePermission(req, 'results');
    if (a.res) return a.res;
    const raw = req.nextUrl.searchParams.get('status');
    const status = raw ? raw.toUpperCase() : null;
    if (status && !(RESULT_FILTERS as readonly string[]).includes(status)) {
      return apiError(400, 'BAD_STATUS', 'สถานะที่ใช้กรองไม่ถูกต้อง');
    }
    const items = await listResults(unitScope(a.user), status);
    return json({ count: items.length, items });
  } catch (e) {
    return serverError('results GET', e);
  }
}
