/**
 * Daily report G9 · G10 · G11 — one function for /report, GET /api/report and the CSV,
 * so report-row and the CSV always show the same numbers.
 * Day of an item = items.submit_date (Asia/Bangkok) · status = current status (after overrides).
 */
import { pool } from './db';
import { formatOkRate, okRate10, rateAlertAttr } from './rules';

export type ReportRow = {
  date: string;
  unit: string;
  unit_name: string;
  total: number;
  ok: number;
  warn: number;
  alert: number;
  invalid: number;
  error: number;
  ok_rate: string; // "60.0" or "NA"
  rate10: number | null;
  alert_attr: 'red' | 'none';
};

export const CSV_HEADER = 'date,unit,total,ok,warn,alert,invalid,error,ok_rate';

export async function dailyReport(date: string): Promise<ReportRow[]> {
  const r = await pool().query<{
    code: string;
    name: string;
    ok: string;
    warn: string;
    alert: string;
    invalid: string;
    error: string;
  }>(
    `SELECT u.code, u.name,
            count(i.*) FILTER (WHERE i.status = 'OK')      AS ok,
            count(i.*) FILTER (WHERE i.status = 'WARN')    AS warn,
            count(i.*) FILTER (WHERE i.status = 'ALERT')   AS alert,
            count(i.*) FILTER (WHERE i.status = 'INVALID') AS invalid,
            count(i.*) FILTER (WHERE i.status = 'ERROR')   AS error
       FROM units u
       LEFT JOIN items i ON i.unit_code = u.code AND i.submit_date = $1::date
      GROUP BY u.code, u.name
      ORDER BY u.code`,
    [date],
  );
  return r.rows.map((x) => {
    const ok = Number(x.ok);
    const warn = Number(x.warn);
    const alert = Number(x.alert);
    const invalid = Number(x.invalid);
    const error = Number(x.error);
    const c = { ok, warn, alert };
    return {
      date,
      unit: x.code,
      unit_name: x.name,
      total: ok + warn + alert + invalid + error,
      ok,
      warn,
      alert,
      invalid,
      error,
      ok_rate: formatOkRate(c),
      rate10: okRate10(c),
      alert_attr: rateAlertAttr(c),
    };
  });
}

function csvCell(v: string | number): string {
  const s = String(v);
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** G11: exactly 9 columns in this order. */
export function reportCsv(rows: readonly ReportRow[]): string {
  const lines = [CSV_HEADER];
  for (const r of rows) {
    lines.push(
      [r.date, r.unit, r.total, r.ok, r.warn, r.alert, r.invalid, r.error, r.ok_rate].map(csvCell).join(','),
    );
  }
  return lines.join('\n') + '\n';
}
