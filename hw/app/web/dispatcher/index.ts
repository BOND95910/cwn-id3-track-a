/**
 * CoolerCheck Outbox Dispatcher · DESIGN §3 · §4 · §6.3–6.5 · REQUIREMENTS FR-04 · G4 · G5
 *
 * - Runs as a loop inside the web process (no extra service): call startDispatcher()
 *   once from instrumentation.ts (NEXT_RUNTIME === 'nodejs'). The call is idempotent.
 * - Pause / resume through dispatcher_state.paused (setDispatcherPaused() or plain SQL).
 * - G4: each claim is a transaction that locks dispatcher_state (id = 1) FOR UPDATE,
 *   chooses the lane with rules.pickLane() and takes the oldest item of that lane with
 *   ORDER BY enqueue_order FOR UPDATE SKIP LOCKED LIMIT 1. seq is set on the first claim only.
 * - G5: POST /v1/detect with Bearer key and X-Attempt; at most MAX_ATTEMPTS sends;
 *   failure = HTTP not 200 · over REQUEST_TIMEOUT_MS · no connection · bad JSON/schema.
 * - X-Request-Id / X-Upstream are stored exactly as received (X-Upstream may hold several
 *   addresses when NGINX tried the next upstream). Never generated here.
 * - Status comes from rules.countBoxes() + rules.evaluateStatus() on the response raw boxes.
 * - upstream_stats feeds /telemetry (§6.5).
 *
 * Env: AI_MODE (mock | gpu) · AI_BASE_URL (NGINX, e.g. http://nginx:8080) · AI_API_KEY ·
 *      UPLOAD_DIR · DISPATCHER_WORKERS (default 4) · DISPATCHER_POLL_MS (default 100)
 */
import { readFile } from 'node:fs/promises';
import { Agent as HttpAgent, request as httpRequest, type IncomingHttpHeaders } from 'node:http';
import { Agent as HttpsAgent, request as httpsRequest } from 'node:https';
import { basename, isAbsolute, join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import type { PoolClient } from 'pg';
import { pool } from '../lib/db';
import {
  MAX_ATTEMPTS,
  REQUEST_TIMEOUT_MS,
  canRetry,
  countBoxes,
  evaluateStatus,
  nextStreak,
  pickLane,
  type Counts,
  type Lane,
  type Status,
} from '../lib/rules';

// ---------------------------------------------------------------------------
// Settings
// ---------------------------------------------------------------------------

/** Paused dispatcher re-checks dispatcher_state every 200 ms (DESIGN §6.3 step 2). */
export const PAUSED_POLL_MS = 200;
/**
 * G5 time line: an answer completed at 60 s succeeds, at 61 s fails. The timer
 * gets a small grace so an answer that lands exactly on 60.000 s is not cut by timer jitter.
 */
export const TIMEOUT_GRACE_MS = 500;
const DEFAULT_WORKERS = 4;
const DEFAULT_POLL_MS = 100;
const ERROR_BACKOFF_MS = 1_000;
const MAX_ERROR_TEXT = 500;

export interface DispatcherConfig {
  mode: 'mock' | 'gpu';
  baseUrl: URL;
  apiKey: string;
  uploadDir: string;
  workers: number;
  pollMs: number;
  timeoutMs: number;
}

function envInt(name: string, fallback: number, min: number, max: number): number {
  const raw = process.env[name];
  const n = raw === undefined || raw.trim() === '' ? NaN : Number(raw);
  if (!Number.isInteger(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

export function configFromEnv(env: NodeJS.ProcessEnv = process.env): DispatcherConfig {
  const mode = env.AI_MODE?.trim().toLowerCase() === 'gpu' ? 'gpu' : 'mock';
  const base = env.AI_BASE_URL?.trim() || (mode === 'mock' ? 'http://nginx:8080' : '');
  if (!base) throw new Error('AI_BASE_URL is required when AI_MODE=gpu (NGINX :8080 of the GPU host)');
  const baseUrl = new URL(base);
  if (baseUrl.protocol !== 'http:' && baseUrl.protocol !== 'https:') {
    throw new Error('AI_BASE_URL must be http(s)');
  }
  return {
    mode,
    baseUrl,
    apiKey: env.AI_API_KEY?.trim() ?? '',
    uploadDir: env.UPLOAD_DIR?.trim() || '/data/uploads',
    workers: envInt('DISPATCHER_WORKERS', DEFAULT_WORKERS, 1, 32),
    pollMs: envInt('DISPATCHER_POLL_MS', DEFAULT_POLL_MS, 10, 10_000),
    timeoutMs: REQUEST_TIMEOUT_MS + TIMEOUT_GRACE_MS,
  };
}

function log(msg: string): void {
  console.log(`[dispatcher] ${msg}`);
}

function logError(msg: string, err?: unknown): void {
  const detail = err instanceof Error ? err.message : err === undefined ? '' : String(err);
  console.error(`[dispatcher] ${msg}${detail ? `: ${detail}` : ''}`);
}

// ---------------------------------------------------------------------------
// Pure helpers (exported for tests)
// ---------------------------------------------------------------------------

/** Header value as received; repeated headers are joined with ", " (never invented). */
export function headerValue(headers: IncomingHttpHeaders, name: string): string | null {
  const v = headers[name.toLowerCase()];
  if (v === undefined) return null;
  const s = Array.isArray(v) ? v.join(', ') : String(v);
  return s === '' ? null : s;
}

/**
 * Addresses inside an X-Upstream value. NGINX $upstream_addr separates retried
 * upstreams with ", " and internal redirects with " : ". "-" means no upstream.
 */
export function parseUpstreams(xUpstream: string | null | undefined): string[] {
  if (!xUpstream) return [];
  return xUpstream
    .split(/\s*,\s*|\s+:\s+/)
    .map((s) => s.trim())
    .filter((s) => s !== '' && s !== '-');
}

export interface DetectRaw {
  boxes: Array<{ cls: string; conf: number; xyxy?: number[] }>;
  conf_threshold: number;
  imgsz?: number;
  [k: string]: unknown;
}

export type ParseResult = { ok: true; raw: DetectRaw } | { ok: false; error: string };

/** Validate a 200 body against §5.3 (only what the dispatcher needs: raw.boxes and raw.conf_threshold). */
export function parseDetectBody(text: string): ParseResult {
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return { ok: false, error: 'invalid JSON in response' };
  }
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { ok: false, error: 'response is not a JSON object' };
  }
  const raw = (body as Record<string, unknown>).raw;
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, error: 'response.raw missing' };
  }
  const r = raw as Record<string, unknown>;
  const th = r.conf_threshold;
  if (typeof th !== 'number' || !Number.isFinite(th) || th < 0 || th > 1) {
    return { ok: false, error: 'response.raw.conf_threshold invalid' };
  }
  if (!Array.isArray(r.boxes)) return { ok: false, error: 'response.raw.boxes missing' };
  for (const b of r.boxes) {
    if (
      !b ||
      typeof b !== 'object' ||
      typeof (b as Record<string, unknown>).cls !== 'string' ||
      typeof (b as Record<string, unknown>).conf !== 'number' ||
      !Number.isFinite((b as Record<string, unknown>).conf as number)
    ) {
      return { ok: false, error: 'response.raw.boxes has an invalid box' };
    }
  }
  return { ok: true, raw: r as DetectRaw };
}

/** Counts from raw (the dispatcher counts itself and ignores `answer`) and the R1–R4/G7 status. */
export function judgeRaw(raw: DetectRaw): { counts: Counts; status: Status } {
  const counts = countBoxes(raw.boxes, raw.conf_threshold);
  return { counts, status: evaluateStatus(counts) };
}

function guessMime(name: string): string {
  return /\.png$/i.test(name) ? 'image/png' : 'image/jpeg';
}

/** multipart/form-data with field `file` = image bytes + original file name (§5.2). */
export function buildMultipart(filename: string, data: Buffer): { body: Buffer; contentType: string } {
  const boundary = `----coolercheck${Date.now().toString(16)}${Math.random().toString(16).slice(2)}`;
  const safeName = basename(filename).replace(/["\r\n\\]/g, '_');
  const head = Buffer.from(
    `--${boundary}\r\n` +
      `Content-Disposition: form-data; name="file"; filename="${safeName}"\r\n` +
      `Content-Type: ${guessMime(safeName)}\r\n\r\n`,
    'utf8',
  );
  const tail = Buffer.from(`\r\n--${boundary}--\r\n`, 'utf8');
  return { body: Buffer.concat([head, data, tail]), contentType: `multipart/form-data; boundary=${boundary}` };
}

function clip(s: string): string {
  return s.length > MAX_ERROR_TEXT ? `${s.slice(0, MAX_ERROR_TEXT)}…` : s;
}

// ---------------------------------------------------------------------------
// HTTP send (one attempt)
// ---------------------------------------------------------------------------

export interface AttemptResult {
  ok: boolean;
  /** HTTP status when a response arrived */
  httpStatus: number | null;
  xRequestId: string | null;
  xUpstream: string | null;
  raw: DetectRaw | null;
  error: string | null;
  elapsedMs: number;
}

const agents = {
  http: new HttpAgent({ keepAlive: true, maxSockets: 64 }),
  https: new HttpsAgent({ keepAlive: true, maxSockets: 64 }),
};

export function sendDetect(
  cfg: Pick<DispatcherConfig, 'baseUrl' | 'apiKey' | 'timeoutMs'>,
  filename: string,
  data: Buffer,
  attempt: number,
): Promise<AttemptResult> {
  const { body, contentType } = buildMultipart(filename, data);
  const url = new URL('/v1/detect', cfg.baseUrl);
  const isHttps = url.protocol === 'https:';
  const started = Date.now();
  const headers: Record<string, string | number> = {
    'Content-Type': contentType,
    'Content-Length': body.length,
    'X-Attempt': String(attempt),
    Accept: 'application/json',
  };
  if (cfg.apiKey) headers.Authorization = `Bearer ${cfg.apiKey}`;

  return new Promise<AttemptResult>((resolve) => {
    let settled = false;
    let httpStatus: number | null = null;
    let resHeaders: IncomingHttpHeaders = {};
    const finish = (partial: Partial<AttemptResult> & { ok: boolean }) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve({
        httpStatus,
        xRequestId: headerValue(resHeaders, 'x-request-id'),
        xUpstream: headerValue(resHeaders, 'x-upstream'),
        raw: null,
        error: null,
        elapsedMs: Date.now() - started,
        ...partial,
      });
    };

    const req = (isHttps ? httpsRequest : httpRequest)(
      url,
      { method: 'POST', headers, agent: isHttps ? agents.https : agents.http },
      (res) => {
        httpStatus = res.statusCode ?? null;
        resHeaders = res.headers;
        const chunks: Buffer[] = [];
        res.on('data', (c: Buffer) => chunks.push(c));
        res.on('error', (e) => finish({ ok: false, error: clip(`response error: ${e.message}`) }));
        res.on('end', () => {
          const text = Buffer.concat(chunks).toString('utf8');
          if (httpStatus !== 200) {
            finish({ ok: false, error: clip(`HTTP ${httpStatus}${text ? ` ${text.trim()}` : ''}`) });
            return;
          }
          const parsed = parseDetectBody(text);
          if (parsed.ok) finish({ ok: true, raw: parsed.raw });
          else finish({ ok: false, error: parsed.error });
        });
      },
    );
    // Deadline counts until the whole answer has arrived (§5.2).
    const timer = setTimeout(() => {
      finish({ ok: false, error: `timeout: no complete answer within ${REQUEST_TIMEOUT_MS / 1000} s` });
      req.destroy(new Error('timeout'));
    }, cfg.timeoutMs);
    req.on('error', (e: NodeJS.ErrnoException) =>
      finish({ ok: false, error: clip(`connect/request error: ${e.code ?? ''} ${e.message}`.trim()) }),
    );
    req.end(body);
  });
}

// ---------------------------------------------------------------------------
// Database steps
// ---------------------------------------------------------------------------

export interface ClaimedItem {
  id: string;
  original_filename: string;
  storage_path: string;
  urgent: boolean;
  seq: number;
  attempts: number;
}

export type ClaimResult = { kind: 'paused' } | { kind: 'idle' } | { kind: 'claimed'; item: ClaimedItem };

/** One G4 claim transaction (DESIGN §6.3 steps 1–6). */
export async function claimNext(client: PoolClient): Promise<ClaimResult> {
  await client.query('BEGIN');
  try {
    let st = await client.query<{ paused: boolean; consecutive_urgent: number; next_seq: number }>(
      'SELECT paused, consecutive_urgent, next_seq FROM dispatcher_state WHERE id = 1 FOR UPDATE',
    );
    if (st.rowCount === 0) {
      await client.query('INSERT INTO dispatcher_state (id) VALUES (1) ON CONFLICT (id) DO NOTHING');
      st = await client.query(
        'SELECT paused, consecutive_urgent, next_seq FROM dispatcher_state WHERE id = 1 FOR UPDATE',
      );
    }
    const state = st.rows[0];
    if (state.paused) {
      await client.query('COMMIT');
      return { kind: 'paused' };
    }

    const w = await client.query<{ u: boolean; n: boolean }>(
      `SELECT EXISTS (SELECT 1 FROM items WHERE status = 'QUEUED' AND urgent) AS u,
              EXISTS (SELECT 1 FROM items WHERE status = 'QUEUED' AND NOT urgent) AS n`,
    );
    const urgentWaiting = w.rows[0].u ? 1 : 0;
    const normalWaiting = w.rows[0].n ? 1 : 0;
    const first = pickLane(Math.max(0, state.consecutive_urgent), urgentWaiting, normalWaiting);
    if (first === null) {
      await client.query('COMMIT');
      return { kind: 'idle' };
    }

    // The chosen lane first; the other lane only if every row of the chosen lane is locked elsewhere.
    const lanes: Lane[] = first === 'urgent' ? ['urgent', 'normal'] : ['normal', 'urgent'];
    let picked: { id: string; urgent: boolean; seq: number | null } | undefined;
    for (const lane of lanes) {
      const r = await client.query<{ id: string; urgent: boolean; seq: number | null }>(
        `SELECT id, urgent, seq FROM items
          WHERE status = 'QUEUED' AND urgent = $1
          ORDER BY enqueue_order
          FOR UPDATE SKIP LOCKED
          LIMIT 1`,
        [lane === 'urgent'],
      );
      if (r.rowCount) {
        picked = r.rows[0];
        break;
      }
    }
    if (!picked) {
      await client.query('COMMIT');
      return { kind: 'idle' };
    }

    // seq only on the first claim; a re-queued item keeps its seq and does not move next_seq.
    const firstClaim = picked.seq === null;
    const nextSeq = firstClaim ? state.next_seq + 1 : state.next_seq;
    const streak = nextStreak(state.consecutive_urgent, picked.urgent, normalWaiting);

    const upd = await client.query<ClaimedItem>(
      `UPDATE items
          SET status = 'PROCESSING',
              seq = COALESCE(seq, $2),
              attempts = attempts + 1,
              picked_at = now()
        WHERE id = $1
        RETURNING id, original_filename, storage_path, urgent, seq, attempts`,
      [picked.id, nextSeq],
    );
    await client.query('UPDATE dispatcher_state SET next_seq = $1, consecutive_urgent = $2 WHERE id = 1', [
      nextSeq,
      streak,
    ]);
    await client.query('COMMIT');
    return { kind: 'claimed', item: upd.rows[0] };
  } catch (e) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw e;
  }
}

/** §6.5: every HTTP answer counts for the upstream that answered (last address of X-Upstream);
 *  earlier addresses in the same X-Upstream are upstreams NGINX gave up on → last_fail_at only. */
export async function recordUpstream(
  db: Pick<PoolClient, 'query'>,
  xUpstream: string | null,
  answered: boolean,
  ok: boolean,
): Promise<void> {
  const addrs = parseUpstreams(xUpstream);
  if (addrs.length === 0) return;
  const last = addrs[addrs.length - 1];
  const failedBefore = addrs.slice(0, -1).filter((a) => a !== last);
  for (const a of new Set(failedBefore)) {
    await db.query(
      `INSERT INTO upstream_stats (upstream, response_count, last_fail_at)
       VALUES ($1, 0, clock_timestamp())
       ON CONFLICT (upstream) DO UPDATE SET last_fail_at = EXCLUDED.last_fail_at`,
      [a],
    );
  }
  await db.query(
    `INSERT INTO upstream_stats (upstream, response_count, last_response_at, last_ok_at, last_fail_at)
     VALUES ($1, $2::int, CASE WHEN $2::int > 0 THEN clock_timestamp() END,
             CASE WHEN $3::boolean THEN clock_timestamp() END,
             CASE WHEN NOT $3::boolean THEN clock_timestamp() END)
     ON CONFLICT (upstream) DO UPDATE SET
       response_count   = upstream_stats.response_count + EXCLUDED.response_count,
       last_response_at = COALESCE(EXCLUDED.last_response_at, upstream_stats.last_response_at),
       last_ok_at       = COALESCE(EXCLUDED.last_ok_at, upstream_stats.last_ok_at),
       last_fail_at     = COALESCE(EXCLUDED.last_fail_at, upstream_stats.last_fail_at)`,
    [last, answered ? 1 : 0, ok],
  );
}

/** Success (§6.4): counts, raw, status, original_status (write-once), headers, finished_at. */
async function saveSuccess(id: string, res: AttemptResult): Promise<boolean> {
  const raw = res.raw!;
  const { counts, status } = judgeRaw(raw);
  const r = await pool().query(
    `UPDATE items
        SET status = $2,
            original_status = COALESCE(original_status, $2),
            cnt_cola = $3, cnt_fanta = $4, cnt_sprite = $5,
            raw = $6::jsonb,
            x_request_id = $7, x_upstream = $8,
            last_error = NULL,
            finished_at = now()
      WHERE id = $1 AND status = 'PROCESSING'`,
    [id, status, counts.cola, counts.fanta, counts.sprite, JSON.stringify(raw), res.xRequestId, res.xUpstream],
  );
  return (r.rowCount ?? 0) > 0;
}

/**
 * Failure (§6.4). attempts < MAX → attempts + 1 in the DB first and return the new number;
 * attempts = MAX → ERROR (no 4th send) and return null. Returns undefined if the row is gone (test reset).
 */
async function saveFailure(id: string, attemptsMade: number, res: AttemptResult): Promise<number | null | undefined> {
  const keepHeaders = res.xRequestId !== null || res.xUpstream !== null;
  if (canRetry(attemptsMade)) {
    const r = await pool().query<{ attempts: number }>(
      `UPDATE items
          SET attempts = attempts + 1,
              last_error = $2,
              x_request_id = CASE WHEN $3 THEN $4 ELSE x_request_id END,
              x_upstream   = CASE WHEN $3 THEN $5 ELSE x_upstream END
        WHERE id = $1 AND status = 'PROCESSING' AND attempts = $6
        RETURNING attempts`,
      [id, res.error, keepHeaders, res.xRequestId, res.xUpstream, attemptsMade],
    );
    return r.rowCount ? r.rows[0].attempts : undefined;
  }
  const r = await pool().query(
    `UPDATE items
        SET status = 'ERROR',
            original_status = COALESCE(original_status, 'ERROR'),
            last_error = $2,
            x_request_id = CASE WHEN $3 THEN $4 ELSE x_request_id END,
            x_upstream   = CASE WHEN $3 THEN $5 ELSE x_upstream END,
            finished_at = now()
      WHERE id = $1 AND status = 'PROCESSING'`,
    [id, res.error, keepHeaders, res.xRequestId, res.xUpstream],
  );
  return r.rowCount ? null : undefined;
}

export function resolveStoragePath(uploadDir: string, storagePath: string): string {
  return isAbsolute(storagePath) ? storagePath : join(uploadDir, storagePath);
}

/** G5 loop for one claimed item: the same worker sends until success or MAX_ATTEMPTS. */
export async function processItem(cfg: DispatcherConfig, item: ClaimedItem): Promise<void> {
  let data: Buffer | null = null;
  let readError: string | null = null;
  try {
    data = await readFile(resolveStoragePath(cfg.uploadDir, item.storage_path));
  } catch (e) {
    readError = clip(`cannot read upload: ${(e as Error).message}`);
  }

  let attempt = item.attempts;
  while (attempt >= 1 && attempt <= MAX_ATTEMPTS) {
    const res: AttemptResult = data
      ? await sendDetect(cfg, item.original_filename, data, attempt)
      : { ok: false, httpStatus: null, xRequestId: null, xUpstream: null, raw: null, error: readError, elapsedMs: 0 };

    if (res.ok) {
      const saved = await saveSuccess(item.id, res);
      if (saved) await recordUpstream(pool(), res.xUpstream, true, true);
      return;
    }
    const next = await saveFailure(item.id, attempt, res);
    if (next !== undefined) await recordUpstream(pool(), res.xUpstream, res.httpStatus !== null, false);
    if (next === undefined || next === null) return; // row gone, or ERROR after attempt MAX_ATTEMPTS
    attempt = next;
  }
}

/**
 * Items left PROCESSING by a previous process (crash/restart) go back to QUEUED
 * (they keep seq and attempts); ones that already used every attempt become ERROR.
 */
export async function recoverOrphans(startedAt: Date): Promise<number> {
  const r = await pool().query(
    `UPDATE items
        SET status = CASE WHEN attempts >= $2 THEN 'ERROR' ELSE 'QUEUED' END,
            original_status = CASE WHEN attempts >= $2 THEN COALESCE(original_status, 'ERROR') ELSE original_status END,
            finished_at = CASE WHEN attempts >= $2 THEN now() ELSE finished_at END,
            last_error = COALESCE(last_error, 'interrupted: dispatcher restarted')
      WHERE status = 'PROCESSING' AND (picked_at IS NULL OR picked_at < $1)`,
    [startedAt, MAX_ATTEMPTS],
  );
  return r.rowCount ?? 0;
}

// ---------------------------------------------------------------------------
// Loop control (one instance per process)
// ---------------------------------------------------------------------------

interface Runtime {
  cfg: DispatcherConfig;
  abort: AbortController;
  workers: Promise<void>[];
  startedAt: Date;
  inFlight: number;
}

const KEY = Symbol.for('coolercheck.dispatcher');
const g = globalThis as unknown as Record<symbol, Runtime | undefined>;

async function workerLoop(rt: Runtime, n: number): Promise<void> {
  const { signal } = rt.abort;
  while (!signal.aborted) {
    let wait = 0;
    try {
      const client = await pool().connect();
      let claim: ClaimResult;
      try {
        claim = await claimNext(client);
      } finally {
        client.release();
      }
      if (claim.kind === 'paused') wait = PAUSED_POLL_MS;
      else if (claim.kind === 'idle') wait = rt.cfg.pollMs;
      else {
        rt.inFlight++;
        try {
          await processItem(rt.cfg, claim.item);
        } finally {
          rt.inFlight--;
        }
      }
    } catch (e) {
      logError(`worker ${n} round failed`, e);
      wait = ERROR_BACKOFF_MS;
    }
    if (wait > 0 && !signal.aborted) await sleep(wait, undefined, { signal }).catch(() => undefined);
  }
}

/** Start the in-process dispatcher (idempotent). Returns false when config is invalid. */
export function startDispatcher(overrides: Partial<DispatcherConfig> = {}): boolean {
  if (g[KEY]) return true;
  let cfg: DispatcherConfig;
  try {
    cfg = { ...configFromEnv(), ...overrides };
  } catch (e) {
    logError('not started', e);
    return false;
  }
  if (!cfg.apiKey) logError('AI_API_KEY is empty; requests are sent without Authorization');
  const rt: Runtime = { cfg, abort: new AbortController(), workers: [], startedAt: new Date(), inFlight: 0 };
  g[KEY] = rt;
  log(`start mode=${cfg.mode} target=${cfg.baseUrl.origin} workers=${cfg.workers}`);
  void (async () => {
    try {
      const n = await recoverOrphans(rt.startedAt);
      if (n) log(`recovered ${n} item(s) left in PROCESSING`);
    } catch (e) {
      logError('orphan recovery skipped', e);
    }
    if (rt.abort.signal.aborted) return;
    for (let i = 0; i < cfg.workers; i++) rt.workers.push(workerLoop(rt, i + 1));
  })();
  return true;
}

/** Stop the loops; in-flight items finish their current attempt chain first. */
export async function stopDispatcher(): Promise<void> {
  const rt = g[KEY];
  if (!rt) return;
  rt.abort.abort();
  await Promise.allSettled(rt.workers);
  g[KEY] = undefined;
}

export function isDispatcherRunning(): boolean {
  return Boolean(g[KEY]);
}

/** Pause / resume through dispatcher_state.paused (what POST /api/test/dispatcher sets). */
export async function setDispatcherPaused(paused: boolean): Promise<boolean> {
  const r = await pool().query<{ paused: boolean }>(
    `INSERT INTO dispatcher_state (id, paused) VALUES (1, $1)
     ON CONFLICT (id) DO UPDATE SET paused = EXCLUDED.paused
     RETURNING paused`,
    [paused],
  );
  return r.rows[0].paused;
}

export async function getDispatcherState(): Promise<{
  paused: boolean;
  consecutive_urgent: number;
  next_seq: number;
  running: boolean;
  in_flight: number;
}> {
  const r = await pool().query<{ paused: boolean; consecutive_urgent: number; next_seq: number }>(
    'SELECT paused, consecutive_urgent, next_seq FROM dispatcher_state WHERE id = 1',
  );
  const row = r.rows[0] ?? { paused: false, consecutive_urgent: 0, next_seq: 0 };
  return { ...row, running: isDispatcherRunning(), in_flight: g[KEY]?.inFlight ?? 0 };
}

