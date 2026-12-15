// TEST-PLAN 2.3 · other capabilities (TC-ART-1 lives in 05-art.spec.ts: no web, no RESET)
import fs from 'node:fs';
import path from 'node:path';
import {
  test, expect, reset, dispatcher, seed, settle, login, submit, final, rows, rowData, goResults, show, names, note,
  pending, upstreamRows, rec, recEnd, dc, waitHealthy, sleep, APP_DIR, TAG, KEY, FINAL_RE,
} from './helpers';

test.beforeEach(async ({ request }) => reset(request));

test('TC-AUTH-1 ล็อกอินได้ครบ 4 บัญชี', async ({ page }) => {
  for (const u of ['staff1', 'staff2', 'reviewer1', 'admin1']) {
    await login(page, u); // clears cookies first
    expect(new URL(page.url()).pathname.startsWith('/login'), `${u} left /login`).toBe(false);
    await expect(page.getByTestId('login-error')).not.toBeVisible();
    await expect(page.getByTestId('build-stamp')).toBeVisible();
    const cookies = await page.context().cookies();
    note(`cookies-${u}`, cookies.map((c) => `${c.name} httpOnly=${c.httpOnly} sameSite=${c.sameSite}`).join('; '));
    expect(cookies.length, `${u} session cookie`).toBeGreaterThan(0);
    for (const c of cookies) expect(c.httpOnly, `${u} ${c.name} httpOnly`).toBe(true);
    await page.waitForTimeout(700);
  }
});

test('TC-AUTH-2 รหัสผ่านผิดเข้าไม่ได้', async ({ page }) => {
  await page.goto('/login');
  await page.getByTestId('login-username').fill('staff1');
  await page.getByTestId('login-password').fill('wrong-pass');
  const [resp] = await Promise.all([
    page.waitForResponse((r) => r.url().endsWith('/api/auth/login') && r.request().method() === 'POST'),
    page.getByTestId('login-submit').click(),
  ]);
  expect(resp.status()).toBe(401);
  await expect(page.getByTestId('login-error')).toBeVisible();
  expect(new URL(page.url()).pathname).toBe('/login');
  expect(await page.context().cookies()).toEqual([]);
});

test('TC-SYS-1 Health check และ build-stamp', async ({ page }) => {
  const r = await page.request.get('/api/health');
  const body = await r.text();
  await show(page, 'GET /api/health', [`status: ${r.status()}`, `body: ${body}`]);
  expect(r.status()).toBe(200);
  expect(JSON.parse(body)).toEqual({ status: 'ok' });
  await page.goto('/login');
  const stamp = await page.getByTestId('build-stamp').innerText();
  note('build-stamp', stamp);
  expect(stamp).toContain(TAG);
  expect(stamp).toContain('mock');
  expect(stamp).toMatch(/\b[0-9a-f]{7}\b/);
  expect(stamp).not.toContain('nogit');
  expect(stamp).toMatch(/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z/);
});

test('TC-OUT-1 Outbox: รับแล้วเป็น QUEUED ก่อนถูกหยิบ', async ({ page, request }) => {
  await dispatcher(request, true);
  await login(page, 'staff1');
  expect((await submit(page, names('a8_f8_s8_q', 1, 3))).status()).toBe(201);
  await goResults(page);
  const before = await rowData(page);
  expect(before).toHaveLength(3);
  for (const r of before)
    expect({ status: r.status, seq: r.seq, attempts: r.attempts, urgent: r.urgent, unit: r.unit }, r.item).toEqual({
      status: 'QUEUED', seq: '', attempts: '0', urgent: 'false', unit: 'U1',
    });
  await dispatcher(request, false);
  await expect
    .poll(async () => (await rowData(page)).map((r) => `${r.status}|${r.attempts}`).join(','), { timeout: 4000, intervals: [200] })
    .toBe('OK|1,OK|1,OK|1');
  expect((await rowData(page)).map((r) => r.seq).sort()).toEqual(['1', '2', '3']);
});

test('TC-DSP-1 Dispatcher บันทึก X-Request-Id/X-Upstream ตามที่ NGINX ส่ง', async ({ page }) => {
  await login(page, 'staff1');
  const files = names('a8_f8_s8_d', 1, 4);
  expect((await submit(page, files)).status()).toBe(201);
  await final(page, files);
  const data = await rowData(page);
  const ids = data.map((r) => r.requestId);
  for (const id of ids) expect(id).toMatch(/^[0-9a-f]{32}$/);
  expect(new Set(ids).size).toBe(4);
  const ups = data.map((r) => r.upstream);
  for (const u of ups) expect(u).not.toBe('');
  await login(page, 'admin1');
  await page.goto('/telemetry');
  await expect(page.getByTestId('upstream-row').first()).toBeVisible();
  const ur = await upstreamRows(page);
  note('upstream-rows', JSON.stringify(ur));
  for (const u of ups) expect(ur.map((x) => x.upstream)).toContain(u);
  expect(ur.reduce((s, x) => s + x.count, 0)).toBe(4);
});

test('TC-RES-1 หน้าผล: รายการใหม่อยู่บน และมี data-* ครบ 9 ตัว', async ({ page }) => {
  await login(page, 'staff1');
  expect((await submit(page, ['a8_f6_s6.jpg'])).status()).toBe(201);
  await final(page, ['a8_f6_s6.jpg']);
  expect((await submit(page, ['a7_f6_s6.jpg'])).status()).toBe(201);
  await final(page, ['a7_f6_s6.jpg']);
  expect((await rowData(page)).map((r) => r.item)).toEqual(['a7_f6_s6.jpg', 'a8_f6_s6.jpg']);
  const need = ['data-item', 'data-unit', 'data-urgent', 'data-status', 'data-original-status', 'data-seq', 'data-attempts', 'data-upstream', 'data-request-id'];
  const attrs = await page.$$eval('[data-testid="result-row"]', (els) => els.map((e) => e.getAttributeNames()));
  for (const a of attrs) expect(need.filter((n) => !a.includes(n))).toEqual([]);
});

test('TC-RES-2 หน้าผลไม่แบ่งหน้า ≥ 300 แถว', async ({ page, playwright }) => {
  test.setTimeout(240_000);
  await seed(playwright, 'staff1', names('a8_f8_s8_m', 1, 300, 3));
  await settle(playwright, 300);
  rec(page);
  await login(page, 'reviewer1');
  await goResults(page);
  await expect(rows(page)).toHaveCount(300);
  const first = await rows(page).first().getAttribute('data-item');
  note('first-row', String(first));
  expect(names('a8_f8_s8_m', 271, 300, 3)).toContain(first); // m300 or a file of the last batch
});

test('TC-TEL-1 telemetry-pending นับเฉพาะรายการปกติที่ค้าง', async ({ page, request, playwright }) => {
  await dispatcher(request, true);
  await seed(playwright, 'staff1', names('a8_f8_s8_t', 1, 7));
  await seed(playwright, 'staff1', names('a8_f8_s8_tu', 1, 3), true);
  rec(page);
  await login(page, 'admin1');
  await page.goto('/telemetry');
  await expect(pending(page)).toHaveText('7');
  await page.waitForTimeout(500);
  const before = await upstreamRows(page);
  note('upstream-rows-before-resume', JSON.stringify(before));
  expect.soft(before, 'upstream-row before RESUME').toHaveLength(2);
  for (const u of before) {
    expect.soft(u.upstream).not.toBe('');
    expect.soft(['up', 'down']).toContain(u.state);
    expect.soft(Number.isFinite(u.count)).toBe(true);
  }
  await dispatcher(request, false);
  const t = Date.now();
  await expect(pending(page)).toHaveText('0', { timeout: 4000 });
  await expect
    .poll(async () => (await upstreamRows(page)).reduce((s, u) => s + u.count, 0), { timeout: Math.max(500, 4000 - (Date.now() - t)) })
    .toBe(10);
});

test('TC-LB-1 กระจายงานไป 2 upstream (least_conn)', async ({ page }) => {
  const since = Date.now() / 1000 - 5;
  await login(page, 'staff1');
  const files = names('a8_f8_s8_lb', 1, 30, 2);
  expect((await submit(page, files)).status()).toBe(201);
  await goResults(page);
  await expect.poll(async () => (await rowData(page)).filter((r) => FINAL_RE.test(r.status)).length, { timeout: 30_000 }).toBe(30);
  await login(page, 'admin1');
  await page.goto('/telemetry');
  await expect.poll(async () => (await upstreamRows(page)).reduce((s, u) => s + u.count, 0), { timeout: 5000 }).toBe(30);
  const ur = await upstreamRows(page);
  note('upstream-rows', JSON.stringify(ur));
  expect(ur).toHaveLength(2);
  for (const u of ur) {
    expect(u.count, u.upstream).toBeGreaterThan(0);
    expect(u.state, u.upstream).toBe('up');
  }
  recEnd(page);
  // supplementary (outside the browser): hw/app/logs/nginx_access.log · log_format hw
  const lines = fs
    .readFileSync(path.join(APP_DIR, 'logs', 'nginx_access.log'), 'utf8')
    .split('\n')
    .map((l) => l.trim().split('|'))
    .filter((f) => f[7] === '/v1/detect' && Number(f[1]) >= since);
  const addrs = new Set(lines.map((f) => f[2]));
  note('nginx-log', `${lines.length} lines since test start · upstream_addr ${[...addrs].join(' ')}`);
  expect.soft(addrs.size, 'distinct upstream addresses in nginx_access.log').toBeGreaterThanOrEqual(2);
  expect.soft(lines.length > 0 && lines.every((f) => f[f.length - 1] === TAG), `last field ${TAG}`).toBe(true);
});

test('TC-SEC-1 NGINX ปฏิเสธคำขอที่ไม่มีหรือผิด Bearer key', async ({ page }) => {
  const js =
    "(async()=>{const mk=()=>{const f=new FormData();f.append('file',new Blob([Buffer.from([255,216,255,217])],{type:'image/jpeg'}),'a8_f8_s8_k.jpg');return f};" +
    "const u='http://nginx:8080/v1/detect';const a=await fetch(u,{method:'POST',body:mk()});" +
    "const b=await fetch(u,{method:'POST',body:mk(),headers:{Authorization:'Bearer wrong-key'}});console.log(JSON.stringify([a.status,b.status]))})()";
  const [a, b] = JSON.parse(dc('exec', '-T', 'web', 'node', '-e', js).trim());
  await show(page, 'web container → POST http://nginx:8080/v1/detect', [`(no Authorization)            → ${a}`, `Authorization: Bearer wrong-key → ${b}`]);
  expect.soft(a, 'no Authorization').toBe(401);
  expect.soft(b, 'wrong key').toBe(401);
  await login(page, 'staff1');
  expect((await submit(page, ['a8_f8_s8_k.jpg'])).status()).toBe(201);
  await final(page, ['a8_f8_s8_k.jpg']);
  const [r] = await rowData(page);
  expect({ status: r.status, attempts: r.attempts }).toEqual({ status: 'OK', attempts: '1' });
});

test('TC-API-1 Test API ต้องมี X-Test-Key และ reset ล้างข้อมูลจริง', async ({ page, playwright }) => {
  await seed(playwright, 'staff1', ['a8_f8_s8_api1.jpg', 'a8_f8_s8_api2.jpg']);
  await settle(playwright, 2);
  rec(page);
  const calls: [string, () => ReturnType<typeof page.request.post>][] = [
    ['POST /api/test/reset (no X-Test-Key)', () => page.request.post('/api/test/reset')],
    ['POST /api/test/reset (X-Test-Key: wrong)', () => page.request.post('/api/test/reset', { headers: { 'X-Test-Key': 'wrong' } })],
    ['POST /api/test/dispatcher {"paused":true} (X-Test-Key: wrong)', () => page.request.post('/api/test/dispatcher', { headers: { 'X-Test-Key': 'wrong' }, data: { paused: true } })],
    ['POST /api/test/reset (X-Test-Key: hw-test-key)', () => page.request.post('/api/test/reset', { headers: KEY })],
  ];
  const status: number[] = [];
  const lines: string[] = [];
  let lastBody = '';
  for (const [label, call] of calls) {
    const r = await call();
    status.push(r.status());
    lastBody = await r.text();
    lines.push(`${label} → ${r.status()} ${lastBody}`);
  }
  await show(page, 'Test API · X-Test-Key', lines);
  expect.soft(status.slice(0, 3), 'missing/wrong header').toEqual([403, 403, 403]);
  expect(status[3]).toBe(200);
  expect(JSON.parse(lastBody)).toEqual({ ok: true });
  await login(page, 'reviewer1');
  await goResults(page);
  await expect(rows(page)).toHaveCount(0);
});

test('TC-BUG-1 ไม่มีคำใบ้ BUG_MODE บนหน้าเว็บและ API', async ({ page }) => {
  const r = await page.request.get('/api/health');
  const body = await r.text();
  await show(page, 'GET /api/health', [`status: ${r.status()}`, `body: ${body}`]);
  expect(body).toBe('{"status":"ok"}');
  await login(page, 'reviewer1');
  for (const p of ['/results', '/report']) {
    await page.goto(p);
    const stamp = await page.getByTestId('build-stamp').evaluate((e) => e.outerHTML);
    expect(stamp.toLowerCase(), `${p} build-stamp`).not.toContain('bug');
    await page.waitForTimeout(800);
  }
});

// Last in this file: stops mock-ai-1 (the G5 time-line file that follows restarts nginx anyway).
test('TC-FO-1 Failover: หยุด mock-ai-1 แล้วงานยังสำเร็จครบ', async ({ page }) => {
  test.setTimeout(240_000);
  dc('stop', 'mock-ai-1');
  try {
    await sleep(10_000);
    rec(page);
    await login(page, 'staff1');
    expect((await submit(page, names('a8_f8_s8_fo', 1, 20, 2))).status()).toBe(201);
    await goResults(page);
    await expect.poll(async () => (await rowData(page)).filter((r) => FINAL_RE.test(r.status)).length, { timeout: 60_000 }).toBe(20);
    const data = await rowData(page);
    expect.soft(data.filter((r) => r.status === 'ERROR').map((r) => r.item), 'ERROR rows').toEqual([]);
    expect.soft(data.filter((r) => r.status !== 'OK').map((r) => r.item), 'non-OK rows').toEqual([]);
    await login(page, 'admin1');
    await page.goto('/telemetry');
    await expect(page.getByTestId('upstream-row').first()).toBeVisible();
    await page.waitForTimeout(1000);
    const ur = await upstreamRows(page);
    note('upstream-rows', JSON.stringify(ur));
    expect.soft(ur.filter((u) => /^[\d.]+:8101$/.test(u.upstream)).map((u) => u.state), 'mock-ai-0 (:8101)').toEqual(['up']);
    expect.soft(ur.filter((u) => /^[\d.]+:8201$/.test(u.upstream)).map((u) => u.state), 'mock-ai-1 (:8201)').toEqual(['down']);
    recEnd(page);
  } finally {
    dc('start', 'mock-ai-1');
    dc('restart', 'nginx'); // hygiene: a restarted container may get a new IP; nginx resolves names only at start
    await waitHealthy();
  }
});
