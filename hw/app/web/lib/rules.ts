/**
 * Business rules of CoolerCheck: R1-R4, G1-G10 (G7 priority included).
 *
 * This file is the ONLY place that holds rule thresholds and the ONLY place
 * that reads the BUG_MODE environment variable. API routes, the dispatcher,
 * the pages and the mock must import from here and never write a threshold.
 *
 * Pure module: no database, no I/O.
 */

export type Status = 'OK' | 'WARN' | 'ALERT' | 'INVALID';
export type FinalStatus = Status | 'ERROR';

export const STATUSES: readonly Status[] = ['OK', 'WARN', 'ALERT', 'INVALID'];

export interface Counts {
  cola: number;
  fanta: number;
  sprite: number;
}

const variant: 0 | 1 = process.env.BUG_MODE?.trim() === '1' ? 1 : 0;

function assertCount(name: string, n: number): void {
  if (!Number.isSafeInteger(n) || n < 0) {
    throw new RangeError(`${name} must be a non-negative integer`);
  }
}

// ---------------------------------------------------------------------------
// R1-R4 and G7
// ---------------------------------------------------------------------------

export const STOCK_OK_MIN = 20 + variant;
export const STOCK_WARN_MIN = 10 + variant;
export const LOW_BRAND_MAX = 2 + variant;
export const OUT_BRAND_N = 0;
export const INVALID_TOTAL_MAX = 45;

export const STATUS_PRIORITY: Readonly<Record<Status, number>> = {
  OK: 0,
  WARN: 1,
  ALERT: 2,
  INVALID: 3,
};

/** G7: the most important status wins. */
export function worstStatus(list: readonly Status[]): Status {
  let best: Status = 'OK';
  for (const s of list) if (STATUS_PRIORITY[s] > STATUS_PRIORITY[best]) best = s;
  return best;
}

export function totalOf(c: Counts): number {
  return c.cola + c.fanta + c.sprite;
}

export function minOf(c: Counts): number {
  return Math.min(c.cola, c.fanta, c.sprite);
}

/** Every status triggered by R1-R4 for these counts (OK when none applies). */
export function triggeredStatuses(c: Counts): Status[] {
  assertCount('cola', c.cola);
  assertCount('fanta', c.fanta);
  assertCount('sprite', c.sprite);
  const t = totalOf(c);
  const n = minOf(c);
  const out: Status[] = [];
  // R1
  if (t >= STOCK_OK_MIN) out.push('OK');
  else if (t >= STOCK_WARN_MIN) out.push('WARN');
  else out.push('ALERT');
  // R2
  if (n === OUT_BRAND_N) out.push('ALERT');
  // R3
  if (n >= 1 && n <= LOW_BRAND_MAX) out.push('WARN');
  // R4
  if (t === 0 || t > INVALID_TOTAL_MAX) out.push('INVALID');
  return out;
}

/** The single status function used by mock mode and GPU mode. */
export function evaluateStatus(c: Counts): Status {
  return worstStatus(triggeredStatuses(c));
}

/** Count boxes with conf >= conf_threshold per class (coca-cola -> cola). */
export function countBoxes(
  boxes: ReadonlyArray<{ cls: string; conf: number }>,
  confThreshold: number,
): Counts {
  const c: Counts = { cola: 0, fanta: 0, sprite: 0 };
  for (const b of boxes) {
    if (!(b.conf >= confThreshold)) continue;
    if (b.cls === 'coca-cola' || b.cls === 'cola') c.cola++;
    else if (b.cls === 'fanta') c.fanta++;
    else if (b.cls === 'sprite') c.sprite++;
  }
  return c;
}

// ---------------------------------------------------------------------------
// Mock file-name parser
// ---------------------------------------------------------------------------

export const DEFAULT_MOCK_COUNTS: Readonly<Counts> = { cola: 8, fanta: 8, sprite: 8 };
const MOCK_NAME_RE = /^a(\d+)_f(\d+)_s(\d+)/;

/** a<cola>_f<fanta>_s<sprite>... ; any other name = a8_f8_s8. */
export function parseMockFilename(name: string): Counts {
  const m = MOCK_NAME_RE.exec(name);
  if (!m) return { ...DEFAULT_MOCK_COUNTS };
  return { cola: Number(m[1]), fanta: Number(m[2]), sprite: Number(m[3]) };
}

// ---------------------------------------------------------------------------
// G1-G3 · batch checks
// ---------------------------------------------------------------------------

export const MIN_BATCH_SIZE = 1;
export const MAX_BATCH_SIZE = 30;
export const MAX_FILE_BYTES = 5_242_880;
export const MAX_URGENT_BATCH = 5;

export type BatchCheck = 'OK' | 'TOO_FEW' | 'TOO_MANY';

/** G1 */
export function checkBatchSize(count: number): BatchCheck {
  if (!Number.isSafeInteger(count)) throw new RangeError('count must be an integer');
  if (count < MIN_BATCH_SIZE) return 'TOO_FEW';
  if (count > MAX_BATCH_SIZE) return 'TOO_MANY';
  return 'OK';
}

/** G2 size: bytes <= 5,242,880 accepted. */
export function isSizeAllowed(sizeBytes: number): boolean {
  assertCount('sizeBytes', sizeBytes);
  return sizeBytes <= MAX_FILE_BYTES;
}

/** G2 type from magic bytes: 'jpg' | 'png' | null. */
export function detectImageType(head: Uint8Array): 'jpg' | 'png' | null {
  if (head.length >= 3 && head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff) return 'jpg';
  const png = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (head.length >= 8 && png.every((b, i) => head[i] === b)) return 'png';
  return null;
}

/** G3: an urgent batch holds at most 5 items. Normal batches are unaffected. */
export function isUrgentBatchAllowed(count: number, urgent: boolean): boolean {
  if (!Number.isSafeInteger(count)) throw new RangeError('count must be an integer');
  return !urgent || count <= MAX_URGENT_BATCH;
}

// ---------------------------------------------------------------------------
// G4 · 4 : 1 order
// ---------------------------------------------------------------------------

export const MAX_URGENT_STREAK = 4 + variant;

export type Lane = 'urgent' | 'normal';

/**
 * Which lane the dispatcher takes next.
 * streak = urgent items taken in a row; null when nothing is waiting.
 */
export function pickLane(streak: number, urgentWaiting: number, normalWaiting: number): Lane | null {
  assertCount('streak', streak);
  assertCount('urgentWaiting', urgentWaiting);
  assertCount('normalWaiting', normalWaiting);
  if (urgentWaiting === 0 && normalWaiting === 0) return null;
  if (urgentWaiting === 0) return 'normal';
  if (normalWaiting === 0) return 'urgent';
  return streak >= MAX_URGENT_STREAK ? 'normal' : 'urgent';
}

/**
 * Streak after a pick. Counts only urgent items taken while a normal item waits: G4 limits that run, so
 * urgent picks with no normal waiting must not carry over and push a later normal ahead of urgent work.
 */
export function nextStreak(streak: number, pickedUrgent: boolean, normalWaiting: number): number {
  return pickedUrgent && normalWaiting > 0 ? streak + 1 : 0;
}

// ---------------------------------------------------------------------------
// G5 · attempts
// ---------------------------------------------------------------------------

export const MAX_ATTEMPTS = 3;
export const REQUEST_TIMEOUT_MS = 60_000;

/** attempts already made; true when another send is allowed. */
export function canRetry(attemptsMade: number): boolean {
  assertCount('attemptsMade', attemptsMade);
  return attemptsMade < MAX_ATTEMPTS;
}

// ---------------------------------------------------------------------------
// G6 · queue ceiling and Retry-After
// ---------------------------------------------------------------------------

export const QUEUE_CEILING = 200;
export const RETRY_GROUP_SIZE = 8;
export const RETRY_STEP_SECONDS = 60;

/** Retry-After (seconds) for P + n over the ceiling: max(60, ceil((P+n-200)/8)*60). */
export function retryAfterSeconds(pending: number, batchSize: number): number {
  assertCount('pending', pending);
  assertCount('batchSize', batchSize);
  const over = pending + batchSize - QUEUE_CEILING;
  const groups = Math.ceil(Math.max(over, 0) / RETRY_GROUP_SIZE);
  return Math.max(RETRY_STEP_SECONDS, groups * RETRY_STEP_SECONDS);
}

export type QueueCheck = { ok: true } | { ok: false; retryAfter: number };

/** pending = normal items QUEUED + PROCESSING system-wide. Urgent batches are never limited. */
export function checkQueueCeiling(pending: number, batchSize: number, urgent: boolean): QueueCheck {
  assertCount('pending', pending);
  assertCount('batchSize', batchSize);
  if (urgent) return { ok: true };
  if (pending + batchSize <= QUEUE_CEILING) return { ok: true };
  return { ok: false, retryAfter: retryAfterSeconds(pending, batchSize) };
}

// ---------------------------------------------------------------------------
// G8 · override reason
// ---------------------------------------------------------------------------

export const MIN_REASON_LENGTH = 10;

/** Length in Unicode code points after trimming. */
export function reasonLength(reason: string): number {
  return Array.from(reason.trim()).length;
}

export function isReasonAllowed(reason: string): boolean {
  return reasonLength(reason) >= MIN_REASON_LENGTH;
}

// ---------------------------------------------------------------------------
// G9 · daily rate, G10 · red flag
// ---------------------------------------------------------------------------

export const RATE_RED_BELOW_TENTHS = 600;

export interface RateCounts {
  ok: number;
  warn: number;
  alert: number;
}

/** rate in tenths of a percent (half up), or null when the divisor is 0. */
export function okRate10(c: RateCounts): number | null {
  assertCount('ok', c.ok);
  assertCount('warn', c.warn);
  assertCount('alert', c.alert);
  const d = c.ok + c.warn + c.alert;
  if (d === 0) return null;
  return Math.floor((2000 * c.ok + d) / (2 * d));
}

/** "60.0" style text, or "NA". */
export function formatOkRate(c: RateCounts): string {
  const r = okRate10(c);
  if (r === null) return 'NA';
  return `${Math.floor(r / 10)}.${r % 10}`;
}

/** G10: rounded rate < 60.0 is red; NA is never red. */
export function isRateRed(c: RateCounts): boolean {
  const r = okRate10(c);
  return r !== null && r < RATE_RED_BELOW_TENTHS;
}

export function rateAlertAttr(c: RateCounts): 'red' | 'none' {
  return isRateRed(c) ? 'red' : 'none';
}
