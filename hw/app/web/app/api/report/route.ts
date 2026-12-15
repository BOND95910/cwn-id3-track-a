// GET /api/report?date=YYYY-MM-DD (default: today Asia/Bangkok) — reviewer only (G9 · G10 · G12)
import type { NextRequest } from 'next/server';
import { requirePermission } from '@/lib/auth';
import { apiError, bangkokToday, isIsoDate, json, serverError } from '@/lib/http';
import { dailyReport } from '@/lib/report';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const a = await requirePermission(req, 'report');
    if (a.res) return a.res;
    const date = req.nextUrl.searchParams.get('date') || bangkokToday();
    if (!isIsoDate(date)) return apiError(400, 'BAD_DATE', 'วันที่ต้องอยู่ในรูปแบบ YYYY-MM-DD');
    return json({ date, rows: await dailyReport(date) });
  } catch (e) {
    return serverError('report GET', e);
  }
}
