// TEST-PLAN 2.2 · G5 time line 59 / 60 / 61 s (TC-G5-4..6) · run last (plan 1.2)
// Before recording: DELAY(ms) -> RESET -> SEED(staff1: file) -> SETTLE(1) · Recorded: LOGIN(staff1) -> /results
// After: DELAY(200) + 10 s (nginx fail_timeout)
import { test, expect, reset, seed, settle, login, goResults, row, rec, recEnd, delay, sleep } from './helpers';

test.beforeEach(async ({ request }) => reset(request));

const CASES = [
  ['TC-G5-4', 'G5 เส้นเวลา: ตอบครบที่ 59 วินาที → สำเร็จ', 59_000, 'a8_f8_s8_t59.jpg', 120_000, 'OK', '1'],
  ['TC-G5-5', 'G5 เส้นเวลา: ตอบครบที่วินาทีที่ 60 (ไม่เกิน 60.0 วินาที) → สำเร็จ', 60_000, 'a8_f8_s8_t60.jpg', 120_000, 'OK', '1'],
  ['TC-G5-6', 'G5 เส้นเวลา: ตอบครบที่ 61 วินาที → ไม่สำเร็จ ครบ 3 ครั้ง → ERROR', 61_000, 'a8_f8_s8_t61.jpg', 240_000, 'ERROR', '3'],
] as const;

for (const [id, name, ms, file, settleMs, status, attempts] of CASES) {
  test(`${id} ${name}`, async ({ page, request, playwright }) => {
    test.setTimeout(600_000);
    try {
      await delay(ms);
      await reset(request);
      await seed(playwright, 'staff1', [file]);
      await settle(playwright, 1, settleMs);
      rec(page);
      await login(page, 'staff1');
      await goResults(page);
      const r = row(page, file);
      const check = async (when: string) => {
        await expect.soft(r, `${when} data-status`).toHaveAttribute('data-status', status);
        await expect.soft(r, `${when} data-original-status`).toHaveAttribute('data-original-status', status);
        await expect.soft(r, `${when} data-attempts`).toHaveAttribute('data-attempts', attempts);
      };
      await check('read 1');
      if (id === 'TC-G5-4') await expect(r).toHaveAttribute('data-request-id', /^[0-9a-f]{32}$/);
      if (id === 'TC-G5-6') {
        await page.waitForTimeout(3000);
        await check('read 2 (+3 s)');
      }
      recEnd(page);
    } finally {
      await delay(200);
      await sleep(10_000);
    }
  });
}
