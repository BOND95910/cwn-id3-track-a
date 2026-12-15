// Shared steps of TEST-PLAN 1.4 (RESET · PAUSE · SEED · SETTLE · LOGIN · SUBMIT · FINAL · DELAY)
import { test as base, expect, type APIRequestContext, type Page, type PlaywrightWorkerArgs } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

export { expect };
export const BASE = 'http://127.0.0.1:3430';
export const KEY = { 'X-Test-Key': 'hw-test-key' };
export const PASS = 'Hw-test-pass';
export const TAG = 'hw-3a-omhr9x';
export const APP_DIR = path.resolve(__dirname, '../../app');
export const FINAL_RE = /^(OK|WARN|ALERT|INVALID|ERROR)$/;

const FIX = path.join(__dirname, 'fixtures', 'out');
if (!fs.existsSync(path.join(FIX, 'a8_f8_s8_5242881.jpg')))
  execFileSync('python', [path.join(__dirname, 'fixtures', 'make_fixtures.py')], { stdio: 'inherit' });
const JPG = fs.readFileSync(path.join(FIX, 'base.jpg'));

type Payload = { name: string; mimeType: string; buffer: Buffer };
/** Upload payload: a byte-exact fixture when one exists (G2), otherwise base.jpg bytes under this name. */
export function file(name: string): Payload {
  const p = path.join(FIX, name);
  if (fs.existsSync(p)) return { name, mimeType: name.endsWith('.png') ? 'image/png' : 'image/jpeg', buffer: fs.readFileSync(p) };
  return { name, mimeType: 'image/jpeg', buffer: JPG };
}
/** names('a8_f8_s8_n', 1, 10, 2) -> a8_f8_s8_n01.jpg … a8_f8_s8_n10.jpg */
export const names = (prefix: string, from: number, to: number, width = 0) =>
  Array.from({ length: to - from + 1 }, (_, i) => `${prefix}${String(from + i).padStart(width, '0')}.jpg`);
export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
export const todayBkk = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Bangkok' }).format(new Date());
export const note = (type: string, description: string) => test.info().annotations.push({ type, description });

// The video starts when the page is created; rec()/recEnd() mark the part that goes into the GIF.
export const test = base.extend({
  page: async ({ page }, use) => {
    (page as any).__t0 = Date.now();
    await use(page);
    await page.waitForTimeout(1000).catch(() => {}); // hold the last frame in the video
  },
});
export const rec = (page: Page) => note('rec-start', String(Date.now() - (page as any).__t0));
export const recEnd = (page: Page) => note('rec-end', String(Date.now() - (page as any).__t0));

// ---------- Test API ----------
export async function reset(request: APIRequestContext) {
  const r = await request.post('/api/test/reset', { headers: KEY });
  expect(r.status(), 'RESET').toBe(200);
  expect(await r.json()).toEqual({ ok: true });
}
export async function dispatcher(request: APIRequestContext, paused: boolean) {
  const r = await request.post('/api/test/dispatcher', { headers: KEY, data: { paused } });
  expect(r.status(), paused ? 'PAUSE' : 'RESUME').toBe(200);
}

// ---------- data setup before recording ----------
type PW = PlaywrightWorkerArgs['playwright'];
export async function apiLogin(playwright: PW, user: string) {
  const ctx = await playwright.request.newContext({ baseURL: BASE });
  const r = await ctx.post('/api/auth/login', { data: { username: user, password: PASS } });
  expect(r.status(), `login ${user}`).toBe(200);
  return ctx;
}
/** SEED(u: files): POST /api/submit in batches of <= 30, every batch must be 201. Returns the created items. */
export async function seed(playwright: PW, user: string, files: string[], urgent = false) {
  const ctx = await apiLogin(playwright, user);
  const items: { id: string; filename: string }[] = [];
  for (let i = 0; i < files.length; i += 30) {
    const chunk = files.slice(i, i + 30);
    // More than 200 normal items in one SEED (TC-RES-2) would hit G6 itself: wait until the queue has room.
    if (!urgent && i + chunk.length > 200) await waitQueueRoom(playwright, chunk.length);
    const form = new FormData();
    for (const n of chunk) form.append('files[]', new File([JPG], n, { type: 'image/jpeg' }));
    form.append('urgent', String(urgent));
    const r = await ctx.post('/api/submit', { multipart: form });
    expect(r.status(), `SEED ${user} batch ${i / 30 + 1}`).toBe(201);
    items.push(...(await r.json()).items);
  }
  await ctx.dispose();
  return items;
}
const tags = (html: string, testid: string) =>
  [...html.matchAll(new RegExp(`<[a-z]+ [^>]*data-testid="${testid}"[^>]*>`, 'g'))].map((m) => m[0]);
const attr = (tag: string, name: string) => tag.match(new RegExp(` ${name}="([^"]*)"`))?.[1];
/** Wait until telemetry-pending (normal QUEUED + PROCESSING, read as admin1) + n <= 200. */
async function waitQueueRoom(playwright: PW, n: number, timeoutMs = 60_000) {
  const ctx = await apiLogin(playwright, 'admin1');
  const t0 = Date.now();
  let p = NaN;
  while (Date.now() - t0 < timeoutMs) {
    p = Number(attr(tags(await (await ctx.get('/telemetry')).text(), 'telemetry-pending')[0] ?? '', 'data-value'));
    if (p + n <= 200) break;
    await sleep(500);
  }
  await ctx.dispose();
  note('seed-wait', `pending ${p} + ${n} after ${Date.now() - t0} ms`);
}
/** SETTLE(n): /report as reviewer1 until the data-total of all units = n. Soft-fails so the browser part still runs. */
export async function settle(playwright: PW, n: number, timeoutMs = 60_000) {
  const ctx = await apiLogin(playwright, 'reviewer1');
  const t0 = Date.now();
  let total = -1;
  while (Date.now() - t0 < timeoutMs) {
    const html = await (await ctx.get('/report')).text();
    total = tags(html, 'report-row').reduce((s, t) => s + Number(attr(t, 'data-total') ?? 0), 0);
    if (total === n) break;
    await sleep(1000);
  }
  await ctx.dispose();
  note('settle', `data-total ${total}/${n} after ${Date.now() - t0} ms`);
  expect.soft(total, `SETTLE(${n}) within ${timeoutMs} ms`).toBe(n);
  return total === n;
}

// ---------- browser steps ----------
export async function login(page: Page, user: string, pass = PASS) {
  await page.context().clearCookies();
  await page.goto('/login');
  await page.getByTestId('login-username').fill(user);
  await page.getByTestId('login-password').fill(pass);
  await page.getByTestId('login-submit').click();
  await page.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 10_000 });
}
export let lastClickAt = 0;
/** SUBMIT(files[, urgent]): returns the response of POST /api/submit. */
export async function submit(page: Page, files: string[], urgent = false) {
  await page.goto('/submit');
  if (files.length) await page.getByTestId('submit-files').setInputFiles(files.map(file));
  if (urgent) await page.getByTestId('submit-urgent').check();
  lastClickAt = Date.now();
  const [resp] = await Promise.all([
    page.waitForResponse((r) => r.url().endsWith('/api/submit') && r.request().method() === 'POST'),
    page.getByTestId('submit-send').click(),
  ]);
  await page.waitForTimeout(600); // let submit-error / submit-ok render for the GIF
  return resp;
}
export const rows = (page: Page) => page.getByTestId('result-row');
export const row = (page: Page, item: string) => page.locator(`[data-testid="result-row"][data-item="${item}"]`);
export type RowData = Record<string, string>;
export const rowData = (page: Page) =>
  page.$$eval('[data-testid="result-row"]', (els) => els.map((e) => ({ ...(e as HTMLElement).dataset }) as Record<string, string>));
/** FINAL(items): at /results wait until every row has a final data-status (page refreshes itself). */
export async function final(page: Page, items: string[], timeout = 10_000) {
  if (!page.url().endsWith('/results')) await page.goto('/results');
  for (const it of items) await expect(row(page, it), `FINAL ${it}`).toHaveAttribute('data-status', FINAL_RE, { timeout });
}
export async function goResults(page: Page) {
  await page.goto('/results');
  await page.getByTestId('results-table').waitFor();
}
/** True when the page was refused: redirected to /login… or answered 403. */
export async function denied(page: Page, url: string) {
  const resp = await page.goto(url);
  const u = new URL(page.url());
  return u.pathname.startsWith('/login') || resp?.status() === 403;
}
/** Show an HTTP exchange on the page so the GIF carries it (plan 1.2 · GIF). */
export async function show(page: Page, title: string, lines: string[]) {
  const esc = (s: string) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]!);
  await page.setContent(
    `<html><body style="font:18px/1.5 Consolas,monospace;padding:28px;background:#0f172a;color:#e2e8f0">` +
      `<h2 style="color:#38bdf8">${esc(title)}</h2><pre style="white-space:pre-wrap">${esc(lines.join('\n'))}</pre></body></html>`,
  );
  await page.waitForTimeout(1500);
}
export async function upstreamRows(page: Page) {
  return page.$$eval('[data-testid="upstream-row"]', (els) =>
    els.map((e) => ({ upstream: e.getAttribute('data-upstream')!, state: e.getAttribute('data-state')!, count: Number(e.getAttribute('data-count')) })),
  );
}
export const pending = (page: Page) => page.getByTestId('telemetry-pending');

// ---------- docker (DELAY · stop mock-ai-1) ----------
export const dc = (...args: string[]) =>
  execFileSync('docker', ['compose', '-p', 'cwn-a-e2e', ...args], { cwd: APP_DIR, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
const webFetchOk = (url: string) => {
  try {
    dc('exec', '-T', 'web', 'node', '-e', `fetch('${url}').then(r=>process.exit(r.status===200?0:1)).catch(()=>process.exit(1))`);
    return true;
  } catch {
    return false;
  }
};
export async function waitHealthy(timeoutMs = 120_000, mocks = ['http://mock-ai-0:8101/health', 'http://mock-ai-1:8201/health']) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeoutMs) {
    const api = await fetch(`${BASE}/api/health`).then((r) => r.status === 200).catch(() => false);
    if (api && mocks.every(webFetchOk)) return;
    await sleep(2000);
  }
  throw new Error('stack not healthy after DELAY/start');
}
/**
 * DELAY(ms): MOCK_DELAY_MS in hw/app/.env -> recreate mock-ai-0/1 -> wait /health (from web) and /api/health.
 * Script addition (reported as a plan gap): recreated mocks can swap IP addresses and the mock nginx resolves
 * upstream names only at start, so nginx is restarted too; without it every request failed (502 -> ERROR).
 */
export async function delay(ms: number) {
  const envPath = path.join(APP_DIR, '.env');
  fs.writeFileSync(envPath, fs.readFileSync(envPath, 'utf8').replace(/^MOCK_DELAY_MS=.*$/m, `MOCK_DELAY_MS=${ms}`));
  dc('up', '-d', '--force-recreate', 'mock-ai-0', 'mock-ai-1');
  dc('restart', 'nginx');
  await waitHealthy();
}
