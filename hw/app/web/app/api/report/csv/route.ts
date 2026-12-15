// GET /api/report/csv?date=YYYY-MM-DD — reviewer only · G11 columns date,unit,total,ok,warn,alert,invalid,error,ok_rate
import type { NextRequest } from 'next/server';
import { requirePermission } from '@/lib/auth';
import { apiError, bangkokToday, isIsoDate, serverError } from '@/lib/http';
import { dailyReport, reportCsv } from '@/lib/report';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const a = await requirePermission(req, 'report');
    if (a.res) return a.res;
    const date = req.nextUrl.searchParams.get('date') || bangkokToday();
    if (!isIsoDate(date)) return apiError(400, 'BAD_DATE', 'วันที่ต้องอยู่ในรูปแบบ YYYY-MM-DD');
    const csv = reportCsv(await dailyReport(date));
    return new Response(csv, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="coolercheck-report-${date}.csv"`,
        'Cache-Control': 'no-store',
      },
    });
  } catch (e) {
    return serverError('report/csv GET', e);
  }
}
