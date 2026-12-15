/**
 * /report — reviewer only (G9 · G10 · G11 · G12). Opens on today (Asia/Bangkok).
 * report-row per unit from dailyReport() — the same function as GET /api/report/csv, so the
 * page and the CSV always match. total = OK + WARN + ALERT + INVALID + ERROR (final statuses).
 */
import ReportDateInput from '@/components/ReportDateInput';
import { requirePage } from '@/components/server/session';
import { bangkokToday, isIsoDate } from '@/lib/http';
import { dailyReport } from '@/lib/report';

export const dynamic = 'force-dynamic';

type SP = Promise<Record<string, string | string[] | undefined>>;

export default async function ReportPage({ searchParams }: { searchParams: SP }) {
  await requirePage('report', '/report');
  const sp = await searchParams;
  const date = typeof sp.date === 'string' && isIsoDate(sp.date) ? sp.date : bangkokToday();
  const rows = await dailyReport(date);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">รายงานรายวัน</h1>
        <div className="flex flex-wrap items-center gap-3">
          <ReportDateInput date={date} />
          <a
            data-testid="report-export-csv"
            href={`/api/report/csv?date=${date}`}
            download={`coolercheck-report-${date}.csv`}
            className="rounded bg-sky-700 px-4 py-1.5 text-sm font-semibold text-white hover:bg-sky-800"
          >
            ส่งออก CSV
          </a>
        </div>
      </div>
      <p className="text-sm text-slate-600">
        อัตรา OK = OK ÷ (OK + WARN + ALERT) ไม่นับ INVALID และ ERROR · แถวสีแดงเมื่ออัตราต่ำกว่า 60.0% · NA เมื่อไม่มีรายการที่นับได้
      </p>
      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white shadow-sm">
        <table data-testid="report-table" data-date={date} className="min-w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
            <tr>
              <th className="px-3 py-2">หน่วยงาน</th>
              <th className="px-3 py-2 text-right">รวม</th>
              <th className="px-3 py-2 text-right">OK</th>
              <th className="px-3 py-2 text-right">WARN</th>
              <th className="px-3 py-2 text-right">ALERT</th>
              <th className="px-3 py-2 text-right">INVALID</th>
              <th className="px-3 py-2 text-right">ERROR</th>
              <th className="px-3 py-2 text-right">อัตรา OK (%)</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const red = r.alert_attr === 'red';
              return (
                <tr
                  key={r.unit}
                  data-testid="report-row"
                  data-unit={r.unit}
                  data-ok-rate={r.ok_rate}
                  data-alert={r.alert_attr}
                  data-total={String(r.total)}
                  data-n-ok={String(r.ok)}
                  data-n-warn={String(r.warn)}
                  data-n-alert={String(r.alert)}
                  data-n-invalid={String(r.invalid)}
                  data-n-error={String(r.error)}
                  className={`border-t border-slate-100 ${red ? 'bg-red-50 text-red-800' : ''}`}
                >
                  <td className="px-3 py-2">
                    <span className="font-semibold">{r.unit}</span> <span className="text-slate-500">{r.unit_name}</span>
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums">{r.total}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{r.ok}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{r.warn}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{r.alert}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{r.invalid}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{r.error}</td>
                  <td className={`px-3 py-2 text-right font-semibold tabular-nums ${red ? 'text-red-700' : ''}`}>
                    {r.ok_rate}
                    {red ? ' ▼' : ''}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
