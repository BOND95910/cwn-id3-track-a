/**
 * /results — staff: own unit only · reviewer: every unit + override (G8 · G12) · admin: refused.
 * Every visible item on ONE page, newest first, no paging (≥ 300 rows), no filter by default.
 * Optional ?status=OK|WARN|ALERT|INVALID|ERROR|QUEUED|PROCESSING filter.
 */
import Link from 'next/link';
import ResultsTable, { type ResultView } from '@/components/ResultsTable';
import { requirePage } from '@/components/server/session';
import { can, unitScope } from '@/lib/auth';
import { RESULT_FILTERS, listResults, type ResultRow } from '@/lib/results';
import { STATUSES } from '@/lib/rules';

export const dynamic = 'force-dynamic';

type SP = Promise<Record<string, string | string[] | undefined>>;

const iso = (d: Date | string | null): string | null =>
  d === null || d === undefined ? null : d instanceof Date ? d.toISOString() : String(d);

function toView(r: ResultRow): ResultView {
  return {
    id: r.id,
    item: r.item,
    unit: r.unit,
    urgent: r.urgent,
    status: r.status,
    original_status: r.original_status,
    seq: r.seq,
    attempts: r.attempts,
    upstream: r.upstream,
    request_id: r.request_id,
    cola: r.cola,
    fanta: r.fanta,
    sprite: r.sprite,
    total: r.total === null ? null : Number(r.total),
    created_at: iso(r.created_at) ?? '',
    finished_at: iso(r.finished_at),
    last_error: r.last_error,
    overridden: r.overridden,
  };
}

export default async function ResultsPage({ searchParams }: { searchParams: SP }) {
  const user = await requirePage('results', '/results');
  const sp = await searchParams;
  const raw = typeof sp.status === 'string' ? sp.status.toUpperCase() : '';
  const filter = (RESULT_FILTERS as readonly string[]).includes(raw) ? raw : null;
  const rows = (await listResults(unitScope(user), filter)).map(toView);
  const canOverride = can(user, 'override');

  const chip = (label: string, value: string | null) => (
    <Link
      key={label}
      href={value ? `/results?status=${value}` : '/results'}
      data-testid="results-filter"
      data-value={value ?? ''}
      aria-current={filter === value ? 'page' : undefined}
      className={`rounded-full border px-3 py-1 text-xs ${
        filter === value ? 'border-sky-700 bg-sky-700 text-white' : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
      }`}
    >
      {label}
    </Link>
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">ผลการตรวจตู้แช่</h1>
          <p className="text-sm text-slate-600">
            {user.role === 'staff' ? `เฉพาะหน่วยงาน ${user.unit_code}` : 'ทุกหน่วยงาน'}
            {canOverride ? ' · กด “แก้ผล” เพื่อแก้สถานะพร้อมเหตุผล' : ''}
          </p>
        </div>
        <nav className="flex flex-wrap gap-1.5">
          {chip('ทั้งหมด', null)}
          {RESULT_FILTERS.map((s) => chip(s, s))}
        </nav>
      </div>
      <ResultsTable
        key={filter ?? 'all'}
        initialRows={rows}
        canOverride={canOverride}
        statuses={[...STATUSES]}
        filter={filter}
      />
    </div>
  );
}
