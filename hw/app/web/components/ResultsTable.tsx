'use client';

/**
 * /results table (FR-06 · DESIGN §7 ส่วนที่ 4):
 * - one result-row per item, newest first, NO paging (≥ 300 rows on one page)
 * - data-item · data-unit · data-urgent · data-status · data-original-status · data-seq (empty until claimed)
 *   · data-attempts · data-upstream · data-request-id
 * - override-open in each row only when canOverride (reviewer) → dialog with override-status ·
 *   override-reason · override-submit · override-error (G8 is decided by the server only)
 * - refreshes from GET /api/results while the page is open (faster while items are still in the queue)
 */
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';

export type ResultView = {
  id: string;
  item: string;
  unit: string;
  urgent: boolean;
  status: string;
  original_status: string | null;
  seq: number | null;
  attempts: number;
  upstream: string | null;
  request_id: string | null;
  cola: number | null;
  fanta: number | null;
  sprite: number | null;
  total: number | null;
  created_at: string;
  finished_at: string | null;
  last_error: string | null;
  overridden: boolean;
};

const STATUS_CLS: Record<string, string> = {
  OK: 'bg-emerald-100 text-emerald-800',
  WARN: 'bg-amber-100 text-amber-800',
  ALERT: 'bg-red-100 text-red-800',
  INVALID: 'bg-slate-200 text-slate-700',
  ERROR: 'bg-red-700 text-white',
  QUEUED: 'bg-sky-50 text-sky-700',
  PROCESSING: 'bg-sky-100 text-sky-800',
};

const IN_QUEUE = new Set(['QUEUED', 'PROCESSING']);

/** Deterministic Asia/Bangkok (UTC+7, no DST) time label, identical on server and client. */
function bkk(iso: string | null): string {
  if (!iso) return '';
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return '';
  return new Date(ms + 7 * 3600_000).toISOString().slice(0, 19).replace('T', ' ');
}

function n(v: number | null): string {
  return v === null || v === undefined ? '–' : String(v);
}

type Dialog = { row: ResultView; status: string; reason: string; error: string | null; busy: boolean };

export default function ResultsTable({
  initialRows,
  canOverride,
  statuses,
  filter,
}: {
  initialRows: ResultView[];
  canOverride: boolean;
  statuses: string[];
  filter: string | null;
}) {
  const [rows, setRows] = useState<ResultView[]>(initialRows);
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const stopped = useRef(false);

  const refresh = useCallback(async () => {
    if (stopped.current) return;
    try {
      const res = await fetch(`/api/results${filter ? `?status=${encodeURIComponent(filter)}` : ''}`, {
        credentials: 'same-origin',
        cache: 'no-store',
      });
      if (res.status === 401 || res.status === 403) {
        stopped.current = true;
        return;
      }
      if (!res.ok) return;
      const body = (await res.json()) as { items?: ResultView[] };
      if (Array.isArray(body.items)) setRows(body.items);
    } catch {
      /* keep the rows we have */
    }
  }, [filter]);

  const busyQueue = rows.some((r) => IN_QUEUE.has(r.status));
  useEffect(() => {
    const t = setInterval(() => {
      if (document.visibilityState === 'visible') void refresh();
    }, busyQueue ? 1500 : 5000);
    return () => clearInterval(t);
  }, [refresh, busyQueue]);

  useEffect(() => {
    if (!dialog) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDialog(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [dialog]);

  function openOverride(row: ResultView) {
    const first = statuses.find((s) => s !== row.status) ?? statuses[0] ?? '';
    setDialog({ row, status: first, reason: '', error: null, busy: false });
  }

  async function submitOverride(e: FormEvent) {
    e.preventDefault();
    if (!dialog) return;
    const d = dialog;
    setDialog({ ...d, busy: true, error: null });
    try {
      const res = await fetch(`/api/items/${encodeURIComponent(d.row.id)}/override`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ status: d.status, reason: d.reason }),
      });
      const body = (await res.json().catch(() => null)) as
        | { message?: string; item?: { status?: string } }
        | null;
      if (!res.ok) {
        setDialog({ ...d, busy: false, error: body?.message ?? `แก้ผลไม่สำเร็จ (HTTP ${res.status})` });
        return;
      }
      const newStatus = body?.item?.status ?? d.status;
      setRows((rs) => rs.map((r) => (r.id === d.row.id ? { ...r, status: newStatus, overridden: true } : r)));
      setDialog(null);
      void refresh();
    } catch {
      setDialog({ ...d, busy: false, error: 'เชื่อมต่อระบบไม่ได้ กรุณาลองใหม่' });
    }
  }

  return (
    <>
      <p className="mb-2 text-sm text-slate-600">
        ทั้งหมด{' '}
        <strong data-testid="results-count" data-count={rows.length}>
          {rows.length}
        </strong>{' '}
        รายการ (ใหม่อยู่บน · ไม่แบ่งหน้า)
      </p>
      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white shadow-sm">
        <table data-testid="results-table" className="min-w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
            <tr>
              <th className="px-2 py-2">ไฟล์</th>
              <th className="px-2 py-2">หน่วยงาน</th>
              <th className="px-2 py-2">ด่วน</th>
              <th className="px-2 py-2">สถานะ</th>
              <th className="px-2 py-2">สถานะเดิม (AI)</th>
              <th className="px-2 py-2 text-right">cola</th>
              <th className="px-2 py-2 text-right">fanta</th>
              <th className="px-2 py-2 text-right">sprite</th>
              <th className="px-2 py-2 text-right">รวม</th>
              <th className="px-2 py-2 text-right">seq</th>
              <th className="px-2 py-2 text-right">ครั้ง</th>
              <th className="px-2 py-2">upstream</th>
              <th className="px-2 py-2">request id</th>
              <th className="px-2 py-2">ส่งเมื่อ</th>
              {canOverride && <th className="px-2 py-2">แก้ผล</th>}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr
                key={r.id}
                data-testid="result-row"
                data-id={r.id}
                data-item={r.item}
                data-unit={r.unit}
                data-urgent={r.urgent ? 'true' : 'false'}
                data-status={r.status}
                data-original-status={r.original_status ?? ''}
                data-seq={r.seq === null || r.seq === undefined ? '' : String(r.seq)}
                data-attempts={String(r.attempts ?? 0)}
                data-upstream={r.upstream ?? ''}
                data-request-id={r.request_id ?? ''}
                className="border-t border-slate-100 align-top"
              >
                <td className="max-w-[260px] break-all px-2 py-1.5 font-mono text-xs">{r.item}</td>
                <td className="px-2 py-1.5">{r.unit}</td>
                <td className="px-2 py-1.5">
                  {r.urgent ? <span className="rounded bg-orange-100 px-1.5 py-0.5 text-xs text-orange-800">ด่วน</span> : ''}
                </td>
                <td className="px-2 py-1.5">
                  <span className={`rounded px-1.5 py-0.5 text-xs font-semibold ${STATUS_CLS[r.status] ?? ''}`}>{r.status}</span>
                  {r.overridden && <span className="ml-1 text-xs text-slate-500">(แก้ผลแล้ว)</span>}
                  {r.status === 'ERROR' && r.last_error && (
                    <div className="mt-0.5 max-w-[220px] truncate text-xs text-red-600" title={r.last_error}>
                      {r.last_error}
                    </div>
                  )}
                </td>
                <td className="px-2 py-1.5 text-xs text-slate-600">{r.original_status ?? ''}</td>
                <td className="px-2 py-1.5 text-right tabular-nums">{n(r.cola)}</td>
                <td className="px-2 py-1.5 text-right tabular-nums">{n(r.fanta)}</td>
                <td className="px-2 py-1.5 text-right tabular-nums">{n(r.sprite)}</td>
                <td className="px-2 py-1.5 text-right tabular-nums">{n(r.total)}</td>
                <td className="px-2 py-1.5 text-right tabular-nums">{r.seq ?? ''}</td>
                <td className="px-2 py-1.5 text-right tabular-nums">{r.attempts}</td>
                <td className="px-2 py-1.5 font-mono text-xs">{r.upstream ?? ''}</td>
                <td className="max-w-[140px] truncate px-2 py-1.5 font-mono text-xs" title={r.request_id ?? ''}>
                  {r.request_id ?? ''}
                </td>
                <td className="whitespace-nowrap px-2 py-1.5 text-xs text-slate-500">{bkk(r.created_at)}</td>
                {canOverride && (
                  <td className="px-2 py-1.5">
                    <button
                      type="button"
                      data-testid="override-open"
                      onClick={() => openOverride(r)}
                      className="rounded border border-slate-300 px-2 py-0.5 text-xs hover:bg-slate-100"
                    >
                      แก้ผล
                    </button>
                  </td>
                )}
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={canOverride ? 15 : 14} className="px-2 py-6 text-center text-slate-500">
                  ยังไม่มีรายการ
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {canOverride && dialog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <form
            role="dialog"
            aria-modal="true"
            aria-labelledby="override-title"
            data-testid="override-dialog"
            data-item={dialog.row.item}
            onSubmit={submitOverride}
            noValidate
            className="w-full max-w-md space-y-4 rounded-lg bg-white p-6 shadow-xl"
          >
            <h2 id="override-title" className="text-lg font-bold">
              แก้ผล · <span className="font-mono text-sm">{dialog.row.item}</span>
            </h2>
            <p className="text-sm text-slate-600">
              สถานะปัจจุบัน {dialog.row.status} · สถานะเดิมจาก AI {dialog.row.original_status ?? '–'}
            </p>
            <label className="block space-y-1">
              <span className="text-sm font-semibold">สถานะใหม่</span>
              <select
                data-testid="override-status"
                value={dialog.status}
                onChange={(e) => setDialog({ ...dialog, status: e.target.value })}
                className="w-full rounded border border-slate-300 px-3 py-2"
              >
                {statuses.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-sm font-semibold">เหตุผล</span>
              <textarea
                data-testid="override-reason"
                value={dialog.reason}
                onChange={(e) => setDialog({ ...dialog, reason: e.target.value })}
                rows={3}
                className="w-full rounded border border-slate-300 px-3 py-2"
              />
            </label>
            {dialog.error && (
              <p data-testid="override-error" role="alert" className="rounded bg-red-50 px-3 py-2 text-sm text-red-700">
                {dialog.error}
              </p>
            )}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                data-testid="override-cancel"
                onClick={() => setDialog(null)}
                className="rounded border border-slate-300 px-4 py-2 text-sm"
              >
                ยกเลิก
              </button>
              <button
                type="submit"
                data-testid="override-submit"
                disabled={dialog.busy}
                className="rounded bg-sky-700 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-800 disabled:opacity-60"
              >
                {dialog.busy ? 'กำลังบันทึก…' : 'บันทึก'}
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
