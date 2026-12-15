// TEST-PLAN 2.2 · common rules G1–G12 (44 Test Cases; TC-G5-4..6 live in 04-g5-timing.spec.ts so they run last)
import fs from 'node:fs';
import type { APIRequestContext, Page } from '@playwright/test';
import {
  test, expect, reset, dispatcher, seed, settle, login, submit, final, rows, row, rowData, goResults, denied, show,
  names, note, pending, todayBkk, rec, recEnd, lastClickAt, FINAL_RE, file,
} from './helpers';

test.beforeEach(async ({ request }) => reset(request));

const submitError = (page: Page) => page.getByTestId('submit-error');
const reportRow = (page: Page, unit: string) => page.locator(`[data-testid="report-row"][data-unit="${unit}"]`);

// ---------------- G1 ----------------
test('TC-G1-1 G1 ชุดว่าง 0 รายการถูกปฏิเสธ', async ({ page }) => {
  await login(page, 'staff1');
  const statuses: number[] = [];
  page.on('response', (r) => {
    if (r.url().endsWith('/api/submit') && r.request().method() === 'POST') statuses.push(r.status());
  });
  await page.goto('/submit');
  await page.getByTestId('submit-send').click();
  await expect(submitError(page)).toBeVisible();
  await expect(submitError(page)).not.toBeEmpty();
  await page.waitForTimeout(800);
  note('submit-requests', JSON.stringify(statuses));
  for (const s of statuses) expect(s, 'POST /api/submit (if sent)').toBe(400);
  await goResults(page);
  await expect(rows(page)).toHaveCount(0);
});

test('TC-G1-2 G1 เส้นล่าง 1 รายการรับ', async ({ page }) => {
  await login(page, 'staff1');
  expect((await submit(page, ['a8_f8_s8_g1-01.jpg'])).status()).toBe(201);
  await final(page, ['a8_f8_s8_g1-01.jpg']);
  await expect(rows(page)).toHaveCount(1);
  await expect(row(page, 'a8_f8_s8_g1-01.jpg')).toHaveAttribute('data-status', 'OK');
});

test('TC-G1-3 G1 เท่ากับเส้นบน 30 รายการรับ และจบเร็ว', async ({ page }) => {
  await login(page, 'staff1');
  const files = names('a8_f8_s8_g1-', 1, 30, 2);
  const resp = await submit(page, files);
  const t = lastClickAt;
  expect(resp.status()).toBe(201);
  await expect(submitError(page)).toHaveCount(0);
  await goResults(page);
  await expect
    .poll(async () => (await rowData(page)).filter((r) => r.status === 'OK').length, { timeout: Math.max(1000, 15_000 - (Date.now() - t)), intervals: [250] })
    .toBe(30);
  note('elapsed-ms', String(Date.now() - t)); // E4: 30 items final <= 15 s after clicking submit-send
  const data = await rowData(page);
  expect(data).toHaveLength(30);
  expect(data.filter((r) => r.unit === 'U1')).toHaveLength(30);
});

test('TC-G1-4 G1 สูงกว่าเส้นบน 31 รายการปฏิเสธทั้งชุด', async ({ page }) => {
  await login(page, 'staff1');
  expect((await submit(page, names('a8_f8_s8_g1-', 1, 31, 2))).status()).toBe(400);
  await expect(submitError(page)).toBeVisible();
  await goResults(page);
  await expect(rows(page)).toHaveCount(0);
});

// ---------------- G2 ----------------
test('TC-G2-1 G2 ขนาดพอดี 5,242,880 ไบต์รับ', async ({ page }) => {
  expect(file('a8_f8_s8_5242880.jpg').buffer.length).toBe(5_242_880);
  await login(page, 'staff1');
  expect((await submit(page, ['a8_f8_s8_5242880.jpg'])).status()).toBe(201);
  await expect(submitError(page)).toHaveCount(0);
  await final(page, ['a8_f8_s8_5242880.jpg']);
  await expect(rows(page)).toHaveCount(1);
  await expect(row(page, 'a8_f8_s8_5242880.jpg')).toHaveAttribute('data-status', 'OK');
});

for (const [id, name, bad] of [
  ['TC-G2-2', 'G2 เกิน 1 ไบต์ (5,242,881) ปฏิเสธทั้งชุด', 'a8_f8_s8_5242881.jpg'],
  ['TC-G2-3', 'G2 ไม่ใช่ภาพ (นามสกุล .jpg) ปฏิเสธทั้งชุด', 'a8_f8_s8_fake.jpg'],
]) {
  test(`${id} ${name}`, async ({ page }) => {
    await login(page, 'staff1');
    expect((await submit(page, [bad, 'a8_f8_s8_ok.jpg'])).status()).toBe(400);
    await expect(submitError(page)).toBeVisible();
    await goResults(page);
    await expect(rows(page)).toHaveCount(0);
  });
}

test('TC-G2-4 G2 PNG จริง และ 5,242,879 ไบต์รับ', async ({ page }) => {
  await login(page, 'staff1');
  const files = ['a8_f8_s8_png.png', 'a8_f8_s8_5242879.jpg'];
  expect((await submit(page, files)).status()).toBe(201);
  await final(page, files);
  await expect(rows(page)).toHaveCount(2);
  for (const f of files) await expect(row(page, f)).toHaveAttribute('data-status', 'OK');
});

// ---------------- G3 ----------------
test('TC-G3-1 G3 ชุดด่วน 4 รายการรับ', async ({ page }) => {
  await login(page, 'staff1');
  const files = names('a8_f8_s8_u', 1, 4);
  expect((await submit(page, files, true)).status()).toBe(201);
  await final(page, files);
  await expect(rows(page)).toHaveCount(4);
  for (const f of files) {
    await expect(row(page, f)).toHaveAttribute('data-urgent', 'true');
    await expect(row(page, f)).toHaveAttribute('data-status', 'OK');
  }
});

test('TC-G3-2 G3 ชุดด่วนเท่ากับเส้น 5 รายการรับ', async ({ page }) => {
  await login(page, 'staff1');
  const files = names('a8_f8_s8_u', 1, 5);
  expect((await submit(page, files, true)).status()).toBe(201);
  await expect(submitError(page)).toHaveCount(0);
  await final(page, files);
  await expect(rows(page)).toHaveCount(5);
  for (const f of files) await expect(row(page, f)).toHaveAttribute('data-urgent', 'true');
});

test('TC-G3-3 G3 ชุดด่วน 6 รายการปฏิเสธทั้งชุด', async ({ page }) => {
  await login(page, 'staff1');
  expect((await submit(page, names('a8_f8_s8_u', 1, 6), true)).status()).toBe(400);
  await expect(submitError(page)).toBeVisible();
  await goResults(page);
  await expect(rows(page)).toHaveCount(0);
});

test('TC-G3-4 G3 ใช้กับชุดด่วนเท่านั้น (ชุดปกติ 6 รายการรับ)', async ({ page }) => {
  await login(page, 'staff1');
  const files = names('a8_f8_s8_u', 1, 6);
  expect((await submit(page, files)).status()).toBe(201);
  await final(page, files);
  await expect(rows(page)).toHaveCount(6);
  for (const f of files) await expect(row(page, f)).toHaveAttribute('data-urgent', 'false');
});

// ---------------- G4 ----------------
const short = (item: string) => item.replace('a8_f8_s8_', '').replace('.jpg', '');
async function seqOrder(page: Page, n: number) {
  await expect.poll(async () => (await rowData(page)).filter((r) => r.seq !== '').length, { timeout: 20_000 }).toBe(n);
  const bySeq = (await rowData(page)).sort((a, b) => Number(a.seq) - Number(b.seq));
  note('seq-order', bySeq.map((r) => `${r.seq}:${short(r.item)}`).join(' '));
  return bySeq;
}

test('TC-G4-1 G4 ลำดับ 4 : 1 ขณะมีปกติรอ (ด่วนติดกัน 3 → ด่วนต่อได้ · 4 → ต้องปกติ)', async ({ page, request }) => {
  await dispatcher(request, true);
  await login(page, 'staff1');
  expect((await submit(page, names('a8_f8_s8_n', 1, 10, 2))).status()).toBe(201);
  expect((await submit(page, names('a8_f8_s8_u', 1, 5, 2), true)).status()).toBe(201);
  expect((await submit(page, names('a8_f8_s8_u', 6, 10, 2), true)).status()).toBe(201);
  await goResults(page);
  await dispatcher(request, false);
  const bySeq = await seqOrder(page, 20);
  let streak = 0;
  let maxStreak = 0;
  bySeq.forEach((r, i) => {
    if (r.urgent !== 'true') return void (streak = 0);
    streak++;
    if (bySeq.slice(i + 1).some((x) => x.urgent === 'false')) maxStreak = Math.max(maxStreak, streak);
  });
  expect.soft(maxStreak, 'urgent streak while normal items wait').toBeLessThanOrEqual(4);
  const n03 = Number(bySeq.find((r) => r.item === 'a8_f8_s8_n03.jpg')!.seq);
  expect.soft(bySeq.filter((r) => r.urgent === 'true' && Number(r.seq) > n03).map((r) => r.item), 'urgent after n03').toEqual([]);
  const urg = bySeq.filter((r) => r.urgent === 'true').map((r) => short(r.item));
  const nor = bySeq.filter((r) => r.urgent === 'false').map((r) => short(r.item));
  expect.soft(urg, 'FIFO urgent').toEqual([...urg].sort());
  expect.soft(nor, 'FIFO normal').toEqual([...nor].sort());
  const expected = ['u01', 'u02', 'u03', 'u04', 'n01', 'u05', 'u06', 'u07', 'u08', 'n02', 'u09', 'u10', 'n03', 'n04', 'n05', 'n06', 'n07', 'n08', 'n09', 'n10'];
  expect(bySeq.map((r) => short(r.item))).toEqual(expected);
});

test('TC-G4-2 G4 ไม่มีปกติรอ → ด่วนติดกันเกิน 4 ได้', async ({ page, request }) => {
  await dispatcher(request, true);
  await login(page, 'staff1');
  expect((await submit(page, names('a8_f8_s8_u', 1, 5, 2), true)).status()).toBe(201);
  expect((await submit(page, ['a8_f8_s8_u06.jpg'], true)).status()).toBe(201);
  await goResults(page);
  await dispatcher(request, false);
  const bySeq = await seqOrder(page, 6);
  expect(bySeq.map((r) => `${r.seq}:${short(r.item)}`)).toEqual(['1:u01', '2:u02', '3:u03', '4:u04', '5:u05', '6:u06']);
  await final(page, names('a8_f8_s8_u', 1, 6, 2));
  for (const r of await rowData(page)) expect(r.status, r.item).toBe('OK');
});

// ---------------- G5 (count line; time line in 04-g5-timing.spec.ts) ----------------
test('TC-G5-1 G5 ล้มเหลว 2 ครั้งแล้วครั้งที่ 3 สำเร็จ', async ({ page }) => {
  await login(page, 'staff1');
  expect((await submit(page, ['a8_f8_s8_fail2.jpg'])).status()).toBe(201);
  await final(page, ['a8_f8_s8_fail2.jpg']);
  const r = row(page, 'a8_f8_s8_fail2.jpg');
  await expect(r).toHaveAttribute('data-status', 'OK');
  await expect(r).toHaveAttribute('data-original-status', 'OK');
  await expect(r).toHaveAttribute('data-attempts', '3');
});

test('TC-G5-2 G5 ล้มเหลวครบ 3 ครั้ง → ERROR ไม่มีครั้งที่ 4 · รายการอื่นไม่ถูกรอ', async ({ page }) => {
  await login(page, 'staff1');
  const [ok, poison] = ['a8_f8_s8_ok.jpg', 'a8_f8_s8_poison.jpg'];
  expect((await submit(page, [ok, poison])).status()).toBe(201);
  await final(page, [ok, poison]);
  const p = row(page, poison);
  await expect(p).toHaveAttribute('data-status', 'ERROR');
  await expect(p).toHaveAttribute('data-attempts', '3');
  await expect(row(page, ok)).toHaveAttribute('data-status', 'OK');
  await expect(row(page, ok)).toHaveAttribute('data-attempts', '1');
  await page.waitForTimeout(3000);
  expect(await p.getAttribute('data-status'), 'after 3 s').toBe('ERROR');
  expect(await p.getAttribute('data-attempts'), 'after 3 s').toBe('3');
});

test('TC-G5-3 G5 ส่งรายการที่ ERROR ใหม่ได้เป็นรายการใหม่', async ({ page, playwright }) => {
  const poison = 'a8_f8_s8_poison.jpg';
  await seed(playwright, 'staff1', [poison]);
  await settle(playwright, 1);
  await login(page, 'staff1');
  expect((await submit(page, [poison])).status()).toBe(201);
  await goResults(page);
  await expect(rows(page).first()).toHaveAttribute('data-status', FINAL_RE, { timeout: 10_000 });
  await expect(rows(page)).toHaveCount(2);
  for (const r of [rows(page).nth(0), rows(page).nth(1)]) {
    await expect(r).toHaveAttribute('data-item', poison);
    await expect(r).toHaveAttribute('data-status', 'ERROR');
    await expect(r).toHaveAttribute('data-attempts', '3');
  }
});

// ---------------- G6 ----------------
async function fillQueue(request: APIRequestContext, playwright: any, n1: number, n2: number) {
  await dispatcher(request, true);
  await seed(playwright, 'staff1', names('a8_f8_s8_p', 1, n1, 3));
  await seed(playwright, 'staff2', names('a8_f8_s8_p', 1, n2, 3));
}

for (const [id, name, n1, n2, total] of [
  ['TC-G6-1', 'G6 ต่ำกว่าเส้น P + n = 199 รับ', 99, 99, 100],
  ['TC-G6-2', 'G6 เท่ากับเส้น P + n = 200 รับ', 100, 99, 101],
] as const) {
  test(`${id} ${name}`, async ({ page, request, playwright }) => {
    await fillQueue(request, playwright, n1, n2);
    rec(page);
    await login(page, 'staff1');
    expect((await submit(page, ['a8_f8_s8_g6.jpg'])).status()).toBe(201);
    await expect(submitError(page)).toHaveCount(0);
    await goResults(page);
    const r = row(page, 'a8_f8_s8_g6.jpg');
    await expect(r).toHaveAttribute('data-status', 'QUEUED');
    if (id === 'TC-G6-1') await expect(r).toHaveAttribute('data-seq', '');
    await expect(rows(page)).toHaveCount(total);
  });
}

test('TC-G6-3 G6 สูงกว่าเส้น P + n = 201 → 429 + Retry-After: 60 ทั้งระบบ', async ({ page, request, playwright }) => {
  await fillQueue(request, playwright, 100, 100);
  rec(page);
  await login(page, 'staff1');
  const resp = await submit(page, ['a8_f8_s8_g6.jpg']);
  expect(resp.status()).toBe(429);
  expect(resp.headers()['retry-after']).toBe('60');
  await expect(submitError(page)).toBeVisible();
  await goResults(page);
  await expect(row(page, 'a8_f8_s8_g6.jpg')).toHaveCount(0);
  await expect(rows(page)).toHaveCount(100);
  await login(page, 'admin1');
  await page.goto('/telemetry');
  await expect(pending(page)).toHaveText('200');
});

test('TC-G6-4 G6 ชุดด่วนไม่ถูกนับและไม่ถูกปฏิเสธ', async ({ page, request, playwright }) => {
  await fillQueue(request, playwright, 100, 100);
  rec(page);
  await login(page, 'staff1');
  const files = names('a8_f8_s8_u', 1, 5);
  expect((await submit(page, files, true)).status()).toBe(201);
  await expect(submitError(page)).toHaveCount(0);
  await goResults(page);
  for (const f of files) await expect(row(page, f)).toHaveAttribute('data-urgent', 'true');
  await login(page, 'admin1');
  await page.goto('/telemetry');
  await expect(pending(page)).toHaveText('200');
});

test('TC-G6-5 G6 สูตร Retry-After เส้นกลุ่มละ 8 (208 · 209 · 216 · 217)', async ({ page, request, playwright }) => {
  await fillQueue(request, playwright, 100, 100);
  rec(page);
  await login(page, 'staff1');
  const got: string[] = [];
  for (const [n, want] of [[8, '60'], [9, '120'], [16, '120'], [17, '180']] as const) {
    const resp = await submit(page, names('a8_f8_s8_r', 1, n, 2));
    got.push(`P+n=${200 + n}: ${resp.status()} Retry-After ${resp.headers()['retry-after']}`);
    expect.soft(resp.status(), `n=${n}`).toBe(429);
    expect.soft(resp.headers()['retry-after'], `Retry-After n=${n}`).toBe(want);
    await expect.soft(submitError(page), `submit-error n=${n}`).toBeVisible();
  }
  note('retry-after', got.join(' | '));
  await goResults(page);
  await expect(rows(page)).toHaveCount(100);
  recEnd(page); // telemetry check is outside the GIF (plan)
  await login(page, 'admin1');
  await page.goto('/telemetry');
  await expect(pending(page)).toHaveText('200');
});

// ---------------- G8 ----------------
async function seedWarn(playwright: any) {
  const [it] = await seed(playwright, 'staff1', ['a7_f6_s6.jpg']);
  await settle(playwright, 1);
  return it;
}
async function override(page: Page, item: string, status: string, reason: string) {
  await row(page, item).getByTestId('override-open').click();
  await page.getByTestId('override-status').selectOption(status);
  await page.getByTestId('override-reason').fill(reason);
  const [resp] = await Promise.all([
    page.waitForResponse((r) => /\/api\/items\/[^/]+\/override$/.test(r.url()) && r.request().method() === 'POST'),
    page.getByTestId('override-submit').click(),
  ]);
  await page.waitForTimeout(600);
  return resp;
}
const is2xx = (s: number) => s >= 200 && s < 300;

for (const [id, name, reason, accept] of [
  ['TC-G8-1', 'G8 เหตุผล 9 ตัวอักษรถูกปฏิเสธ', 'shelf low', false],
  ['TC-G8-2', 'G8 เหตุผล 10 ตัวอักษรรับ เก็บสถานะเดิม', 'shelf low!', true],
  ['TC-G8-3', 'G8 เหตุผล 11 ตัวอักษรรับ', 'shelf low!!', true],
  ['TC-G8-4', 'G8 นับหลังตัดช่องว่างหัวท้าย', '  shelf low  ', false],
] as const) {
  test(`${id} ${name}`, async ({ page, playwright }) => {
    await seedWarn(playwright);
    await login(page, 'reviewer1');
    await goResults(page);
    const resp = await override(page, 'a7_f6_s6.jpg', 'OK', reason);
    const r = row(page, 'a7_f6_s6.jpg');
    if (accept) {
      expect(is2xx(resp.status()), `override status ${resp.status()}`).toBe(true);
      await expect(page.getByTestId('override-error')).toHaveCount(0);
      await expect(r).toHaveAttribute('data-status', 'OK', { timeout: 5000 });
    } else {
      expect(resp.status()).toBe(400);
      await expect(page.getByTestId('override-error')).toBeVisible();
      await page.waitForTimeout(2500); // one refresh cycle
      await expect(r).toHaveAttribute('data-status', 'WARN');
    }
    await expect(r).toHaveAttribute('data-original-status', 'WARN');
  });
}

test('TC-G8-5 G8 เฉพาะผู้ตรวจทาน: staff1 ไม่เห็นปุ่ม · staff1/admin1 เรียก API ได้ 403', async ({ page, playwright }) => {
  const it = await seedWarn(playwright);
  rec(page);
  await login(page, 'staff1');
  await goResults(page);
  await expect(rows(page)).toHaveCount(1);
  await expect(page.getByTestId('override-open')).toHaveCount(0);
  const body = { status: 'OK', reason: 'shelf low!!' };
  const call = async (who: string) => {
    const r = await page.request.post(`/api/items/${it.id}/override`, { data: body });
    await show(page, `${who} → POST /api/items/${it.id}/override`, [`request: ${JSON.stringify(body)}`, `response: ${r.status()} ${await r.text()}`]);
    return r.status();
  };
  const s1 = await call('staff1');
  await login(page, 'admin1');
  const s2 = await call('admin1');
  expect.soft(s1, 'staff1').toBe(403);
  expect.soft(s2, 'admin1').toBe(403);
  await login(page, 'reviewer1');
  await goResults(page);
  await expect(row(page, 'a7_f6_s6.jpg')).toHaveAttribute('data-status', 'WARN');
  await expect(row(page, 'a7_f6_s6.jpg')).toHaveAttribute('data-original-status', 'WARN');
});

test('TC-G8-6 G8 แก้ซ้ำ 2 ครั้ง สถานะเดิมยังเป็นค่าก่อนแก้ครั้งแรก', async ({ page, playwright }) => {
  await seedWarn(playwright);
  await login(page, 'reviewer1');
  await goResults(page);
  const r = row(page, 'a7_f6_s6.jpg');
  expect(is2xx((await override(page, 'a7_f6_s6.jpg', 'OK', 'shelf low!')).status())).toBe(true);
  await expect(r).toHaveAttribute('data-status', 'OK', { timeout: 5000 });
  expect(is2xx((await override(page, 'a7_f6_s6.jpg', 'ALERT', 'recount 2nd')).status())).toBe(true);
  await expect(r).toHaveAttribute('data-status', 'ALERT', { timeout: 5000 });
  await expect(r).toHaveAttribute('data-original-status', 'WARN');
});

// ---------------- G9 · G10 · G11 ----------------
const OK = (from: number, to: number) => names('a8_f8_s8_ok', from, to, 3);
const WARN = (from: number, to: number) => names('a7_f6_s6_w', from, to, 3);
async function expectReport(page: Page, unit: string, want: Record<string, string>) {
  const r = reportRow(page, unit);
  for (const [k, v] of Object.entries(want)) await expect.soft(r, `${unit} ${k}`).toHaveAttribute(k, v);
}

test('TC-G9-1 G9 ตัวหารเป็น 0 แสดง NA · ไม่นับ INVALID/ERROR', async ({ page, playwright }) => {
  await seed(playwright, 'staff1', ['a0_f0_s0_i001.jpg', 'a8_f8_s8_poison001.jpg']);
  await settle(playwright, 2);
  await login(page, 'reviewer1');
  await page.goto('/report');
  await expectReport(page, 'U1', { 'data-total': '2', 'data-n-invalid': '1', 'data-n-error': '1', 'data-ok-rate': 'NA', 'data-alert': 'none' });
  await expectReport(page, 'U2', { 'data-total': '0', 'data-ok-rate': 'NA' });
});

test('TC-G9-2 G9 ปัดครึ่งขึ้น 6.25 → 6.3', async ({ page, playwright }) => {
  await seed(playwright, 'staff1', [...OK(1, 1), ...WARN(1, 15)]);
  await settle(playwright, 16);
  await login(page, 'reviewer1');
  await page.goto('/report');
  await expectReport(page, 'U1', { 'data-ok-rate': '6.3', 'data-alert': 'red', 'data-n-ok': '1', 'data-n-warn': '15', 'data-total': '16' });
});

const SEVEN = [...OK(1, 3), ...WARN(1, 2), 'a0_f0_s0_i001.jpg', 'a8_f8_s8_poison001.jpg'];

test('TC-G9-3 G9 ใช้สถานะหลังแก้ · total ไม่เปลี่ยน', async ({ page, playwright }) => {
  await seed(playwright, 'staff1', SEVEN);
  await settle(playwright, 7);
  await login(page, 'reviewer1');
  await page.goto('/report');
  await expectReport(page, 'U1', { 'data-ok-rate': '60.0', 'data-alert': 'none', 'data-total': '7' });
  await goResults(page);
  const resp = await override(page, 'a7_f6_s6_w001.jpg', 'OK', 'recount ok');
  expect(is2xx(resp.status())).toBe(true);
  await expect(row(page, 'a7_f6_s6_w001.jpg')).toHaveAttribute('data-status', 'OK', { timeout: 5000 });
  await page.goto('/report');
  await expectReport(page, 'U1', {
    'data-ok-rate': '80.0', 'data-n-ok': '4', 'data-n-warn': '1', 'data-n-invalid': '1', 'data-n-error': '1', 'data-total': '7',
  });
});

test('TC-G9-4 G9 วันของรายการ: report-date ค่าเริ่มต้นวันนี้ (Asia/Bangkok) · วันอื่นไม่มีรายการ', async ({ page, playwright }) => {
  await seed(playwright, 'staff1', OK(1, 1));
  await settle(playwright, 1);
  const today = todayBkk();
  const y = new Date(`${today}T00:00:00Z`);
  y.setUTCDate(y.getUTCDate() - 1);
  const yesterday = y.toISOString().slice(0, 10);
  await login(page, 'reviewer1');
  await page.goto('/report');
  await expect(page.getByTestId('report-date')).toHaveValue(today);
  await expectReport(page, 'U1', { 'data-total': '1', 'data-ok-rate': '100.0' });
  await page.getByTestId('report-date').fill(yesterday);
  await expect(page.getByTestId('report-table')).toHaveAttribute('data-date', yesterday, { timeout: 5000 });
  for (const u of ['U1', 'U2']) await expectReport(page, u, { 'data-total': '0', 'data-ok-rate': 'NA' });
});

for (const [id, name, nOk, nWarn, rate, alert] of [
  ['TC-G10-1', 'G10 ต่ำกว่าเกณฑ์ 0.1 (59.9) → แดง', 82, 55, '59.9', 'red'],
  ['TC-G10-2', 'G10 เท่ากับเกณฑ์ 60.0 → ไม่แดง', 3, 2, '60.0', 'none'],
  ['TC-G10-3', 'G10 สูงกว่าเกณฑ์ 0.1 (60.1) → ไม่แดง', 83, 55, '60.1', 'none'],
] as const) {
  test(`${id} ${name}`, async ({ page, playwright }) => {
    await seed(playwright, 'staff1', [...OK(1, nOk), ...WARN(1, nWarn)]);
    await settle(playwright, nOk + nWarn);
    rec(page);
    await login(page, 'reviewer1');
    await page.goto('/report');
    const want: Record<string, string> = { 'data-ok-rate': rate, 'data-alert': alert };
    if (id !== 'TC-G10-2') Object.assign(want, { 'data-n-ok': String(nOk), 'data-n-warn': String(nWarn) });
    await expectReport(page, 'U1', want);
  });
}

test('TC-G11-1 G11 CSV คอลัมน์ถูกและตรงกับ report-row', async ({ page, playwright }) => {
  const today = todayBkk();
  await seed(playwright, 'staff1', SEVEN);
  await seed(playwright, 'staff2', ['a8_f8_s8_ok001.jpg', 'a3_f3_s3_a001.jpg']);
  await settle(playwright, 9);
  await login(page, 'reviewer1');
  await page.goto('/report');
  const rr = await page.$$eval('[data-testid="report-row"]', (els) => els.map((e) => ({ ...(e as HTMLElement).dataset }) as Record<string, string>));
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByTestId('report-export-csv').click()]);
  const csv = fs.readFileSync((await dl.path())!, 'utf8');
  const api = await page.request.get(`/api/report/csv?date=${today}`);
  const lines = csv.split(/\r?\n/).filter((l) => l !== '');
  await show(page, `report-export-csv → ${dl.suggestedFilename()} · GET /api/report/csv?date=${today} = ${api.status()}`, lines);
  expect(api.status()).toBe(200);
  expect(lines[0]).toBe('date,unit,total,ok,warn,alert,invalid,error,ok_rate');
  expect.soft(lines).toContain(`${today},U1,7,3,2,0,1,1,60.0`);
  expect.soft(lines).toContain(`${today},U2,2,1,0,1,0,0,50.0`);
  for (const l of lines.slice(1)) {
    const [date, unit, total, ok, warn, alrt, invalid, error, okRate] = l.split(',');
    const d = rr.find((x) => x.unit === unit);
    expect.soft(date, l).toBe(today);
    expect.soft({ total, ok, warn, alrt, invalid, error, okRate }, `CSV ${unit} = report-row`).toEqual({
      total: d?.total, ok: d?.nOk, warn: d?.nWarn, alrt: d?.nAlert, invalid: d?.nInvalid, error: d?.nError, okRate: d?.okRate,
    });
  }
  expect(rr.find((x) => x.unit === 'U2')?.alert).toBe('red');
});

// ---------------- G12 ----------------
test('TC-G12-1 G12 พนักงานขายเห็นเฉพาะเขตตัวเอง', async ({ page, playwright }) => {
  await seed(playwright, 'staff1', ['a8_f8_s8_s1a.jpg', 'a8_f8_s8_s1b.jpg']);
  await seed(playwright, 'staff2', ['a8_f8_s8_s2a.jpg']);
  await settle(playwright, 3);
  await login(page, 'staff2');
  await goResults(page);
  await expect(rows(page)).toHaveCount(1);
  const data = await rowData(page);
  expect(data.map((r) => r.unit)).toEqual(['U2']);
  expect(data.filter((r) => r.item.startsWith('a8_f8_s8_s1'))).toEqual([]);
  await expect(page.getByTestId('override-open')).toHaveCount(0);
});

test('TC-G12-2 G12 พนักงานขายเข้า /report และ /telemetry ไม่ได้', async ({ page }) => {
  await login(page, 'staff1');
  expect.soft(await denied(page, '/report'), '/report').toBe(true);
  await expect.soft(page.getByTestId('report-row')).toHaveCount(0);
  await page.waitForTimeout(800);
  expect.soft(await denied(page, '/telemetry'), '/telemetry').toBe(true);
  await expect.soft(pending(page)).toHaveCount(0);
  await page.waitForTimeout(800);
  await page.goto('/submit');
  await expect(page.getByTestId('submit-files')).toBeVisible();
});

const anonForm = (name: string) => {
  const f = new FormData();
  f.append('files[]', new File([file(name).buffer], name, { type: 'image/jpeg' }));
  f.append('urgent', 'false');
  return f;
};

test('TC-G12-3 G12 ผู้ดูแลระบบดู /telemetry อย่างเดียว', async ({ page }) => {
  await login(page, 'admin1');
  await page.goto('/telemetry');
  await expect(pending(page)).toBeVisible();
  await expect.soft(page.getByTestId('upstream-row').first(), 'upstream-row shown').toBeVisible({ timeout: 4000 });
  for (const p of ['/submit', '/results', '/report']) {
    expect.soft(await denied(page, p), p).toBe(true);
    await page.waitForTimeout(600);
  }
  const r = await page.request.post('/api/submit', { multipart: anonForm('a8_f8_s8_adm.jpg') });
  await show(page, 'admin1 → POST /api/submit (a8_f8_s8_adm.jpg)', [`response: ${r.status()} ${await r.text()}`]);
  expect.soft(r.status(), 'POST /api/submit as admin1').toBe(403);
  await page.goto('/telemetry');
  await expect(pending(page)).toHaveText('0');
});

test('TC-G12-4 G12 ผู้ตรวจทานเห็นทุกเขต แก้ผลได้ ดูรายงานได้', async ({ page, playwright }) => {
  await seed(playwright, 'staff1', ['a8_f8_s8_s1a.jpg']);
  await seed(playwright, 'staff2', ['a8_f8_s8_s2a.jpg']);
  await settle(playwright, 2);
  await login(page, 'reviewer1');
  await goResults(page);
  await expect(rows(page)).toHaveCount(2);
  expect((await rowData(page)).map((r) => r.unit).sort()).toEqual(['U1', 'U2']);
  for (const i of [0, 1]) await expect(rows(page).nth(i).getByTestId('override-open')).toHaveCount(1);
  await page.goto('/report');
  await expect(page.getByTestId('report-row')).toHaveCount(2);
  await expect(reportRow(page, 'U1')).toHaveCount(1);
  await expect(reportRow(page, 'U2')).toHaveCount(1);
  await page.waitForTimeout(800);
  expect(await denied(page, '/telemetry'), '/telemetry').toBe(true);
});

test('TC-G12-5 G12 ผู้ไม่ได้ล็อกอินถูกกันทั้งหน้าและ API', async ({ page }) => {
  for (const p of ['/results', '/submit', '/report', '/telemetry']) {
    expect.soft(await denied(page, p), p).toBe(true);
    await page.waitForTimeout(500);
  }
  const r = await page.request.post('/api/submit', { multipart: anonForm('a8_f8_s8_anon.jpg') });
  await show(page, '(no session) → POST /api/submit (a8_f8_s8_anon.jpg)', [`response: ${r.status()} ${await r.text()}`]);
  expect(r.status()).toBe(401);
});
