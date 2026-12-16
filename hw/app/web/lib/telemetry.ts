/**
 * /telemetry data (FR-09 · DESIGN §6.5): telemetry-pending + one upstream-row per upstream.
 * README: one row per upstream, data-count since reset -> the configured upstreams are listed from the start
 * with count 0: AI_UPSTREAMS (comma list of host:port; mock default mock-ai-0:8101,mock-ai-1:8201; GPU mode
 * without it: only upstreams that answered), resolved to ip:port like nginx $upstream_addr (= X-Upstream).
 */
import { lookup } from 'node:dns/promises';
import { pool } from './db';

export const UPSTREAM_SILENT_MS = 30_000;

export type UpstreamRow = {
  upstream: string;
  state: 'up' | 'down';
  count: number;
  last_response_at: string | null;
  last_ok_at: string | null;
  last_fail_at: string | null;
};

export type Telemetry = {
  pending: number; // normal items QUEUED + PROCESSING (same P as G6)
  pending_urgent: number;
  paused: boolean;
  upstreams: UpstreamRow[];
  server_time: string;
};

type StatRow = {
  upstream: string;
  response_count: number;
  last_response_at: Date | null;
  last_ok_at: Date | null;
  last_fail_at: Date | null;
};

const t = (d: Date | null) => (d ? d.getTime() : null);

const CACHE = Symbol.for('coolercheck.telemetry.upstreams');
const g = globalThis as unknown as Record<symbol, Map<string, string> | undefined>;

function configured(): string[] {
  const env = process.env.AI_UPSTREAMS;
  const list = env ? env.split(',') : process.env.AI_MODE === 'gpu' ? [] : ['mock-ai-0:8101', 'mock-ai-1:8201'];
  return list.map((s) => s.trim()).filter(Boolean);
}

/** host:port -> ip:port; the last good address is kept while the name does not resolve (container stopped). */
async function resolveUpstreams(): Promise<string[]> {
  const cache = (g[CACHE] ??= new Map());
  const out: string[] = [];
  for (const hp of configured()) {
    const i = hp.lastIndexOf(':');
    const host = i > 0 ? hp.slice(0, i) : hp;
    if (/^\d+\.\d+\.\d+\.\d+$/.test(host)) {
      out.push(hp);
      continue;
    }
    try {
      const a = await lookup(host, { family: 4 });
      cache.set(hp, `${a.address}:${hp.slice(i + 1)}`);
    } catch {
      /* not resolvable now: keep the cached address */
    }
    const v = cache.get(hp);
    if (v) out.push(v);
  }
  return out;
}

export function upstreamState(row: StatRow, all: readonly StatRow[], nowMs: number): 'up' | 'down' {
  const ok = t(row.last_ok_at);
  const fail = t(row.last_fail_at);
  // (a) the latest request to this upstream failed
  if (fail !== null && (ok === null || fail > ok)) return 'down';
  // (b) silent for 30 s while another upstream answered within 30 s
  const last = t(row.last_response_at);
  const silent = last === null || nowMs - last > UPSTREAM_SILENT_MS;
  if (silent) {
    const othersActive = all.some((o) => {
      if (o.upstream === row.upstream) return false;
      const l = t(o.last_response_at);
      return l !== null && nowMs - l <= UPSTREAM_SILENT_MS;
    });
    if (othersActive) return 'down';
  }
  return 'up';
}

export async function getTelemetry(): Promise<Telemetry> {
  const [p, s, d, names] = await Promise.all([
    pool().query<{ normal: string; urgent: string }>(
      `SELECT count(*) FILTER (WHERE NOT urgent) AS normal, count(*) FILTER (WHERE urgent) AS urgent
         FROM items WHERE status IN ('QUEUED','PROCESSING')`,
    ),
    pool().query<StatRow>(
      `SELECT upstream, response_count, last_response_at, last_ok_at, last_fail_at
         FROM upstream_stats ORDER BY upstream`,
    ),
    pool().query<{ paused: boolean; now: Date }>(`SELECT paused, now() AS now FROM dispatcher_state WHERE id = 1`),
    resolveUpstreams(),
  ]);
  const seen = new Set(s.rows.map((r) => r.upstream));
  const rows: StatRow[] = [
    ...s.rows,
    ...names.filter((u) => !seen.has(u)).map((u) => ({ upstream: u, response_count: 0, last_response_at: null, last_ok_at: null, last_fail_at: null })),
  ].sort((a, b) => a.upstream.localeCompare(b.upstream));
  const nowMs = d.rows[0]?.now ? d.rows[0].now.getTime() : Date.now();
  const iso = (x: Date | null) => (x ? x.toISOString() : null);
  return {
    pending: Number(p.rows[0]?.normal ?? 0),
    pending_urgent: Number(p.rows[0]?.urgent ?? 0),
    paused: d.rows[0]?.paused ?? false,
    upstreams: rows.map((r) => ({
      upstream: r.upstream,
      state: upstreamState(r, rows, nowMs),
      count: r.response_count,
      last_response_at: iso(r.last_response_at),
      last_ok_at: iso(r.last_ok_at),
      last_fail_at: iso(r.last_fail_at),
    })),
    server_time: new Date(nowMs).toISOString(),
  };
}
