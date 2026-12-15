// TEST-PLAN 2.1 · R1–R4 · G7 · mock (22 Test Cases)
// Common steps: RESET -> LOGIN(staff1) -> SUBMIT([file]) -> FINAL(file)
// Common expectations: ROWS = 1 · data-unit U1 · data-urgent false · data-attempts 1 · data-original-status = data-status
import { test, expect, reset, login, submit, final, rows, row } from './helpers';

test.beforeEach(async ({ request }) => reset(request));

const CASES: [id: string, name: string, file: string, status: string][] = [
  ['TC-R1-1', 'R1 สต็อกรวมต่ำกว่าเส้น 10 (T 9)', 'a3_f3_s3.jpg', 'ALERT'],
  ['TC-R1-2', 'R1 เท่ากับเส้น 10 (T 10)', 'a4_f3_s3.jpg', 'WARN'],
  ['TC-R1-3', 'R1 สูงกว่าเส้น 10 (T 11)', 'a5_f3_s3.jpg', 'WARN'],
  ['TC-R1-4', 'R1 ต่ำกว่าเส้น 20 (T 19)', 'a7_f6_s6.jpg', 'WARN'],
  ['TC-R1-5', 'R1 เท่ากับเส้น 20 (T 20)', 'a8_f6_s6.jpg', 'OK'],
  ['TC-R1-6', 'R1 สูงกว่าเส้น 20 (T 21)', 'a9_f6_s6.jpg', 'OK'],
  ['TC-R2-1', 'R2 ยี่ห้อหมด (N 0)', 'a12_f12_s0.jpg', 'ALERT'],
  ['TC-R3-1', 'R3 ใกล้หมด N 1', 'a12_f12_s1.jpg', 'WARN'],
  ['TC-R3-2', 'R3 ใกล้หมด N 2', 'a12_f12_s2.jpg', 'WARN'],
  ['TC-R3-3', 'R3 เท่ากับเส้น N = 3', 'a12_f12_s3.jpg', 'OK'],
  ['TC-R3-4', 'R3 สูงกว่าเส้น N = 3', 'a12_f12_s4.jpg', 'OK'],
  ['TC-R4-1', 'R4 ภาพว่าง T 0', 'a0_f0_s0.jpg', 'INVALID'],
  ['TC-R4-2', 'R4 เท่ากับเส้นล่าง T 1', 'a1_f0_s0.jpg', 'ALERT'],
  ['TC-R4-3', 'R4 สูงกว่าเส้นล่าง T 2', 'a1_f1_s0.jpg', 'ALERT'],
  ['TC-R4-4', 'R4 ต่ำกว่าเส้นบน T 44', 'a20_f18_s6.jpg', 'OK'],
  ['TC-R4-5', 'R4 เท่ากับเส้นบน T 45', 'a20_f19_s6.jpg', 'OK'],
  ['TC-R4-6', 'R4 สูงกว่าเส้นบน T 46', 'a20_f20_s6.jpg', 'INVALID'],
  ['TC-PRI-1', 'G7 R2 (ALERT) ชน R4 (INVALID)', 'a0_f0_s0_pri.jpg', 'INVALID'],
  ['TC-PRI-2', 'G7 R3 (WARN) ชน R4 (INVALID)', 'a30_f15_s1.jpg', 'INVALID'],
  ['TC-MOCK-1', 'ชื่อไฟล์ไม่ตรงรูปแบบใช้ค่าตั้งต้น', 'cooler.jpg', 'OK'],
  ['TC-PRI-3', 'G7 R1 (ALERT) ชน R3 (WARN) ไม่ลดระดับ', 'a5_f3_s1.jpg', 'ALERT'],
];

for (const [id, name, file, status] of CASES) {
  test(`${id} ${name}`, async ({ page }) => {
    await login(page, 'staff1');
    const resp = await submit(page, [file]);
    expect(resp.status(), 'POST /api/submit').toBe(201);
    await final(page, [file]);
    await expect(rows(page)).toHaveCount(1);
    const r = row(page, file);
    await expect(r).toHaveAttribute('data-status', status);
    await expect(r).toHaveAttribute('data-original-status', status);
    await expect(r).toHaveAttribute('data-unit', 'U1');
    await expect(r).toHaveAttribute('data-urgent', 'false');
    await expect(r).toHaveAttribute('data-attempts', '1');
  });
}

test('TC-MOCK-2 mock อ่านข้อความต่อท้ายได้ และค่าเกิน 999 ใช้ค่าตั้งต้น', async ({ page }) => {
  await login(page, 'staff1');
  const files = ['a12_f12_s0_x.jpg', 'a1000_f8_s8.jpg'];
  expect((await submit(page, files)).status()).toBe(201);
  await final(page, files);
  await expect(rows(page)).toHaveCount(2);
  await expect(row(page, 'a12_f12_s0_x.jpg')).toHaveAttribute('data-status', 'ALERT');
  await expect(row(page, 'a1000_f8_s8.jpg')).toHaveAttribute('data-status', 'OK');
});
