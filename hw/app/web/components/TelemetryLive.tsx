'use client';

/**
 * /telemetry body (FR-09 · DESIGN §6.5): telemetry-pending = normal items QUEUED + PROCESSING (same P as G6)
 * and one upstream-row per upstream (data-upstream = X-Upstream · data-state up/down · data-count).
 * Refreshes from GET /api/telemetry every 2 s.
 */
import { useEffect, useState } from 'react';
import type { Telemetry } from '@/lib/telemetry';

function bkk(iso: string | null): string {
  if (!iso) return '–';
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return '–';
  return new Date(ms + 7 * 3600_000).toISOString().slice(11, 19);
}

export default function TelemetryLive({ initial }: { initial: Telemetry }) {
  const [t, setT] = useState<Telemetry>(initial);
  useEffect(() => {
    let stop = false;
    const tick = async () => {
      if (stop || document.visibilityState !== 'visible') return;
      try {
        const res = await fetch('/api/telemetry', { credentials: 'same-origin', cache: 'no-store' });
        if (res.status === 401 || res.status === 403) {
          stop = true;
          return;
        }
        if (res.ok) setT((await res.json()) as Telemetry);
      } catch {
        /* keep last values */
      }
    };
    const id = setInterval(tick, 2000);
    return () => {
      stop = true;
      clearInterval(id);
    };
  }, []);

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
          <div className="text-xs text-slate-500">งานปกติค้างคิว (QUEUED + PROCESSING)</div>
          <div className="text-3xl font-bold tabular-nums">
            <span data-testid="telemetry-pending" data-value={String(t.pending)}>
              {t.pending}
            </span>
          </div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
          <div className="text-xs text-slate-500">งานด่วนค้างคิว</div>
          <div data-testid="telemetry-pending-urgent" data-value={String(t.pending_urgent)} className="text-3xl font-bold tabular-nums">
            {t.pending_urgent}
          </div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
          <div className="text-xs text-slate-500">Dispatcher</div>
          <div data-testid="telemetry-dispatcher" data-paused={t.paused ? 'true' : 'false'} className="text-xl font-bold">
            {t.paused ? 'หยุดชั่วคราว' : 'ทำงาน'}
          </div>
          <div className="text-xs text-slate-500">เวลาเซิร์ฟเวอร์ {t.server_time}</div>
        </div>
      </div>

      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white shadow-sm">
        <table data-testid="upstream-table" className="min-w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
            <tr>
              <th className="px-3 py-2">upstream</th>
              <th className="px-3 py-2">สถานะ</th>
              <th className="px-3 py-2 text-right">จำนวนคำตอบ</th>
              <th className="px-3 py-2">ตอบล่าสุด</th>
              <th className="px-3 py-2">สำเร็จล่าสุด</th>
              <th className="px-3 py-2">ล้มเหลวล่าสุด</th>
            </tr>
          </thead>
          <tbody>
            {t.upstreams.map((u) => (
              <tr
                key={u.upstream}
                data-testid="upstream-row"
                data-upstream={u.upstream}
                data-state={u.state}
                data-count={String(u.count)}
                className="border-t border-slate-100"
              >
                <td className="px-3 py-2 font-mono">{u.upstream}</td>
                <td className="px-3 py-2">
                  <span
                    className={`rounded px-2 py-0.5 text-xs font-semibold ${
                      u.state === 'up' ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'
                    }`}
                  >
                    {u.state}
                  </span>
                </td>
                <td className="px-3 py-2 text-right tabular-nums">{u.count}</td>
                <td className="px-3 py-2 tabular-nums">{bkk(u.last_response_at)}</td>
                <td className="px-3 py-2 tabular-nums">{bkk(u.last_ok_at)}</td>
                <td className="px-3 py-2 tabular-nums">{bkk(u.last_fail_at)}</td>
              </tr>
            ))}
            {t.upstreams.length === 0 && (
              <tr>
                <td colSpan={6} className="px-3 py-6 text-center text-slate-500">
                  ยังไม่มีคำตอบจาก upstream ใดตั้งแต่ reset
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
