# TEST REPORT · CoolerCheck (ข้อ 10 · แทร็ก A) · ระยะ D4

**วันที่รัน:** 2026-12-15 14:12 (Asia/Bangkok) · ใช้เวลารวม 11.2 นาที  
**ผู้รัน:** Claude Code (Claude Opus 5.5) ตามที่ผู้สอบสั่ง · รันแบบ black-box (อ่านเฉพาะ `docs/` ที่อนุญาต · `test/` · `docker-compose.yml` · `.env.example` · ไม่เปิด `BUGS-SECRET.md` และโค้ดเว็บ)  
**ที่มาของตัวเลข:** ตารางทั้งหมดสร้างจาก `test/e2e/results.json` ด้วย `test/e2e/make_report.py` · สาเหตุของข้อที่ไม่ผ่านอยู่ใน `test/e2e/failure-classes.json`  
**TC-ART-1:** รันแยกเมื่อ 2026-12-20 02:56 (Asia/Bangkok) หลังจบระยะ M ตามแผนหัวข้อ 1.2 · ผลมาจาก `test/e2e/results-art.json` (รอบที่ 2 `results-art-run2.json`) แทนผล "ยังไม่รัน" ของรอบ D4

## 1. สภาพแวดล้อม

| เรื่อง | ค่า |
|---|---|
| ระบบที่ทดสอบ | `hw/app` โหมดจำลอง · `docker compose -p cwn-a-e2e up -d --build` · `.env` คัดจาก `.env.example` (`AI_MODE=mock` · `BUG_MODE=0` · `ENABLE_TEST_API=1` · `MOCK_DELAY_MS=200`) · commit `9ee133d` ตาม `build-stamp` (HEAD ตอนสร้างรายงาน `781ea6f`) |
| URL | `http://127.0.0.1:3430` · ก่อนทุก Test Case `POST /api/test/reset` (ยกเว้น TC-ART-1) |
| เครื่องมือ | Windows 11 · Docker Desktop · Node v24.14.0 · `@playwright/test` 1.65.0 · Chromium (headless) · viewport 1280 × 720 · workers 1 · retries 0 · video on |
| ไฟล์ทดสอบ | `test/e2e/fixtures/make_fixtures.py` (Pillow: JPEG 640 × 360 · ไฟล์ G2 ขนาดตรงไบต์ · ไฟล์ปลอม · PNG) |
| GIF | `test/e2e/make_gifs.py` (ffmpeg palettegen/paletteuse · 10 fps · กว้าง 960 px · เริ่มหลังขั้นเตรียมข้อมูล) → `evidence/gif/<TC>.gif` |

## 2. สรุปจำนวน

| ทั้งหมด | ผ่าน | ไม่ผ่าน | ยังไม่รัน |
|---|---|---|---|
| 80 | 78 | 2 | 0 |

| สาเหตุของข้อที่ไม่ผ่าน | จำนวน |
|---|---|
| เว็บผิด | 2 |
| แผนผิด | 0 |
| สคริปต์ผิด | 0 |

| ระดับ | ผ่าน / ทั้งหมด |
|---|---|
| Must | 64 / 66 |
| Should | 14 / 14 |

## 3. ผลรายข้อ (เรียงตาม TEST-PLAN)

| # | รหัส | ระดับ | ผล | เวลา (วิ) | GIF | สาเหตุ | เหตุผล (1 บรรทัด) |
|---|---|---|---|---|---|---|---|
| 1 | TC-R1-1 | Must | ผ่าน | 2.3 | [`evidence/gif/TC-R1-1.gif`](../evidence/gif/TC-R1-1.gif) (2.5 วิ · 449 KB) |  |  |
| 2 | TC-R1-2 | Must | ผ่าน | 2.2 | [`evidence/gif/TC-R1-2.gif`](../evidence/gif/TC-R1-2.gif) (2.4 วิ · 452 KB) |  |  |
| 3 | TC-R1-3 | Must | ผ่าน | 2.2 | [`evidence/gif/TC-R1-3.gif`](../evidence/gif/TC-R1-3.gif) (2.5 วิ · 467 KB) |  |  |
| 4 | TC-R1-4 | Must | ผ่าน | 2.2 | [`evidence/gif/TC-R1-4.gif`](../evidence/gif/TC-R1-4.gif) (2.4 วิ · 428 KB) |  |  |
| 5 | TC-R1-5 | Must | ผ่าน | 2.2 | [`evidence/gif/TC-R1-5.gif`](../evidence/gif/TC-R1-5.gif) (2.4 วิ · 412 KB) |  |  |
| 6 | TC-R1-6 | Must | ผ่าน | 2.2 | [`evidence/gif/TC-R1-6.gif`](../evidence/gif/TC-R1-6.gif) (2.4 วิ · 405 KB) |  |  |
| 7 | TC-R2-1 | Must | ผ่าน | 2.2 | [`evidence/gif/TC-R2-1.gif`](../evidence/gif/TC-R2-1.gif) (2.4 วิ · 409 KB) |  |  |
| 8 | TC-R3-1 | Must | ผ่าน | 2.2 | [`evidence/gif/TC-R3-1.gif`](../evidence/gif/TC-R3-1.gif) (2.4 วิ · 425 KB) |  |  |
| 9 | TC-R3-2 | Must | ผ่าน | 2.2 | [`evidence/gif/TC-R3-2.gif`](../evidence/gif/TC-R3-2.gif) (2.5 วิ · 442 KB) |  |  |
| 10 | TC-R3-3 | Must | ผ่าน | 2.2 | [`evidence/gif/TC-R3-3.gif`](../evidence/gif/TC-R3-3.gif) (2.4 วิ · 422 KB) |  |  |
| 11 | TC-R3-4 | Must | ผ่าน | 2.2 | [`evidence/gif/TC-R3-4.gif`](../evidence/gif/TC-R3-4.gif) (2.5 วิ · 438 KB) |  |  |
| 12 | TC-R4-1 | Must | ผ่าน | 2.2 | [`evidence/gif/TC-R4-1.gif`](../evidence/gif/TC-R4-1.gif) (2.4 วิ · 444 KB) |  |  |
| 13 | TC-R4-2 | Must | ผ่าน | 2.3 | [`evidence/gif/TC-R4-2.gif`](../evidence/gif/TC-R4-2.gif) (2.5 วิ · 482 KB) |  |  |
| 14 | TC-R4-3 | Must | ผ่าน | 2.2 | [`evidence/gif/TC-R4-3.gif`](../evidence/gif/TC-R4-3.gif) (2.5 วิ · 462 KB) |  |  |
| 15 | TC-R4-4 | Must | ผ่าน | 2.2 | [`evidence/gif/TC-R4-4.gif`](../evidence/gif/TC-R4-4.gif) (2.5 วิ · 444 KB) |  |  |
| 16 | TC-R4-5 | Must | ผ่าน | 2.2 | [`evidence/gif/TC-R4-5.gif`](../evidence/gif/TC-R4-5.gif) (2.4 วิ · 421 KB) |  |  |
| 17 | TC-R4-6 | Must | ผ่าน | 2.2 | [`evidence/gif/TC-R4-6.gif`](../evidence/gif/TC-R4-6.gif) (2.4 วิ · 433 KB) |  |  |
| 18 | TC-PRI-1 | Must | ผ่าน | 2.2 | [`evidence/gif/TC-PRI-1.gif`](../evidence/gif/TC-PRI-1.gif) (2.4 วิ · 418 KB) |  |  |
| 19 | TC-PRI-2 | Must | ผ่าน | 2.2 | [`evidence/gif/TC-PRI-2.gif`](../evidence/gif/TC-PRI-2.gif) (2.4 วิ · 448 KB) |  |  |
| 20 | TC-MOCK-1 | Must | ผ่าน | 2.2 | [`evidence/gif/TC-MOCK-1.gif`](../evidence/gif/TC-MOCK-1.gif) (2.4 วิ · 444 KB) |  |  |
| 21 | TC-PRI-3 | Must | ผ่าน | 2.2 | [`evidence/gif/TC-PRI-3.gif`](../evidence/gif/TC-PRI-3.gif) (2.4 วิ · 405 KB) |  |  |
| 22 | TC-MOCK-2 | Should | ผ่าน | 2.2 | [`evidence/gif/TC-MOCK-2.gif`](../evidence/gif/TC-MOCK-2.gif) (2.5 วิ · 487 KB) |  |  |
| 23 | TC-G1-1 | Must | ผ่าน | 2.5 | [`evidence/gif/TC-G1-1.gif`](../evidence/gif/TC-G1-1.gif) (2.9 วิ · 454 KB) |  |  |
| 24 | TC-G1-2 | Should | ผ่าน | 2.2 | [`evidence/gif/TC-G1-2.gif`](../evidence/gif/TC-G1-2.gif) (2.4 วิ · 453 KB) |  |  |
| 25 | TC-G1-3 | Must | ผ่าน | 3.9 | [`evidence/gif/TC-G1-3.gif`](../evidence/gif/TC-G1-3.gif) (4.6 วิ · 1594 KB) |  |  |
| 26 | TC-G1-4 | Must | ผ่าน | 2.2 | [`evidence/gif/TC-G1-4.gif`](../evidence/gif/TC-G1-4.gif) (2.4 วิ · 408 KB) |  |  |
| 27 | TC-G2-1 | Must | ผ่าน | 2.6 | [`evidence/gif/TC-G2-1.gif`](../evidence/gif/TC-G2-1.gif) (2.9 วิ · 514 KB) |  |  |
| 28 | TC-G2-2 | Must | ผ่าน | 2.5 | [`evidence/gif/TC-G2-2.gif`](../evidence/gif/TC-G2-2.gif) (2.8 วิ · 420 KB) |  |  |
| 29 | TC-G2-3 | Must | ผ่าน | 2.2 | [`evidence/gif/TC-G2-3.gif`](../evidence/gif/TC-G2-3.gif) (2.4 วิ · 425 KB) |  |  |
| 30 | TC-G2-4 | Should | ผ่าน | 2.5 | [`evidence/gif/TC-G2-4.gif`](../evidence/gif/TC-G2-4.gif) (2.9 วิ · 490 KB) |  |  |
| 31 | TC-G3-1 | Should | ผ่าน | 2.3 | [`evidence/gif/TC-G3-1.gif`](../evidence/gif/TC-G3-1.gif) (2.5 วิ · 611 KB) |  |  |
| 32 | TC-G3-2 | Must | ผ่าน | 2.2 | [`evidence/gif/TC-G3-2.gif`](../evidence/gif/TC-G3-2.gif) (2.5 วิ · 583 KB) |  |  |
| 33 | TC-G3-3 | Must | ผ่าน | 2.2 | [`evidence/gif/TC-G3-3.gif`](../evidence/gif/TC-G3-3.gif) (2.4 วิ · 401 KB) |  |  |
| 34 | TC-G3-4 | Should | ผ่าน | 2.2 | [`evidence/gif/TC-G3-4.gif`](../evidence/gif/TC-G3-4.gif) (2.4 วิ · 632 KB) |  |  |
| 35 | TC-G4-1 | Must | ผ่าน | 5.7 | [`evidence/gif/TC-G4-1.gif`](../evidence/gif/TC-G4-1.gif) (6.7 วิ · 2173 KB) |  |  |
| 36 | TC-G4-2 | Must | ผ่าน | 5.0 | [`evidence/gif/TC-G4-2.gif`](../evidence/gif/TC-G4-2.gif) (6.0 วิ · 1243 KB) |  |  |
| 37 | TC-G5-1 | Must | ผ่าน | 4.0 | [`evidence/gif/TC-G5-1.gif`](../evidence/gif/TC-G5-1.gif) (5.1 วิ · 640 KB) |  |  |
| 38 | TC-G5-2 | Must | ผ่าน | 7.2 | [`evidence/gif/TC-G5-2.gif`](../evidence/gif/TC-G5-2.gif) (8.2 วิ · 968 KB) |  |  |
| 39 | TC-G5-3 | Should | ผ่าน | 5.2 | [`evidence/gif/TC-G5-3.gif`](../evidence/gif/TC-G5-3.gif) (5.4 วิ · 683 KB) |  |  |
| 40 | TC-G5-4 | Must | ผ่าน | 84.1 | [`evidence/gif/TC-G5-4.gif`](../evidence/gif/TC-G5-4.gif) (1.9 วิ · 391 KB) |  |  |
| 41 | TC-G5-5 | Must | ผ่าน | 83.5 | [`evidence/gif/TC-G5-5.gif`](../evidence/gif/TC-G5-5.gif) (2.2 วิ · 363 KB) |  |  |
| 42 | TC-G5-6 | Must | ผ่าน | 207.6 | [`evidence/gif/TC-G5-6.gif`](../evidence/gif/TC-G5-6.gif) (5.5 วิ · 952 KB) |  |  |
| 43 | TC-G6-1 | Must | ผ่าน | 2.5 | [`evidence/gif/TC-G6-1.gif`](../evidence/gif/TC-G6-1.gif) (2.7 วิ · 828 KB) |  |  |
| 44 | TC-G6-2 | Must | ผ่าน | 2.6 | [`evidence/gif/TC-G6-2.gif`](../evidence/gif/TC-G6-2.gif) (2.5 วิ · 854 KB) |  |  |
| 45 | TC-G6-3 | Must | ผ่าน | 2.8 | [`evidence/gif/TC-G6-3.gif`](../evidence/gif/TC-G6-3.gif) (2.4 วิ · 416 KB) |  |  |
| 46 | TC-G6-4 | Must | ผ่าน | 2.7 | [`evidence/gif/TC-G6-4.gif`](../evidence/gif/TC-G6-4.gif) (2.5 วิ · 635 KB) |  |  |
| 47 | TC-G6-5 | Must | ผ่าน | 4.9 | [`evidence/gif/TC-G6-5.gif`](../evidence/gif/TC-G6-5.gif) (4.6 วิ · 854 KB) |  |  |
| 48 | TC-G8-1 | Must | ผ่าน | 6.0 | [`evidence/gif/TC-G8-1.gif`](../evidence/gif/TC-G8-1.gif) (4.7 วิ · 913 KB) |  |  |
| 49 | TC-G8-2 | Must | ผ่าน | 3.3 | [`evidence/gif/TC-G8-2.gif`](../evidence/gif/TC-G8-2.gif) (2.3 วิ · 381 KB) |  |  |
| 50 | TC-G8-3 | Must | ผ่าน | 3.3 | [`evidence/gif/TC-G8-3.gif`](../evidence/gif/TC-G8-3.gif) (2.2 วิ · 354 KB) |  |  |
| 51 | TC-G8-4 | Should | ผ่าน | 6.0 | [`evidence/gif/TC-G8-4.gif`](../evidence/gif/TC-G8-4.gif) (4.7 วิ · 932 KB) |  |  |
| 52 | TC-G8-5 | Must | ผ่าน | 6.0 | [`evidence/gif/TC-G8-5.gif`](../evidence/gif/TC-G8-5.gif) (4.9 วิ · 572 KB) |  |  |
| 53 | TC-G8-6 | Should | ผ่าน | 4.0 | [`evidence/gif/TC-G8-6.gif`](../evidence/gif/TC-G8-6.gif) (2.6 วิ · 723 KB) |  |  |
| 54 | TC-G9-1 | Must | ผ่าน | 2.6 | [`evidence/gif/TC-G9-1.gif`](../evidence/gif/TC-G9-1.gif) (1.5 วิ · 259 KB) |  |  |
| 55 | TC-G9-2 | Must | ผ่าน | 2.7 | [`evidence/gif/TC-G9-2.gif`](../evidence/gif/TC-G9-2.gif) (1.6 วิ · 243 KB) |  |  |
| 56 | TC-G9-3 | Must | ผ่าน | 3.4 | [`evidence/gif/TC-G9-3.gif`](../evidence/gif/TC-G9-3.gif) (2.9 วิ · 787 KB) |  |  |
| 57 | TC-G9-4 | Should | ผ่าน | 2.7 | [`evidence/gif/TC-G9-4.gif`](../evidence/gif/TC-G9-4.gif) (1.3 วิ · 362 KB) |  |  |
| 58 | TC-G10-1 | Must | ผ่าน | 10.1 | [`evidence/gif/TC-G10-1.gif`](../evidence/gif/TC-G10-1.gif) (1.2 วิ · 345 KB) |  |  |
| 59 | TC-G10-2 | Must | ผ่าน | 2.6 | [`evidence/gif/TC-G10-2.gif`](../evidence/gif/TC-G10-2.gif) (1.5 วิ · 224 KB) |  |  |
| 60 | TC-G10-3 | Must | ผ่าน | 10.0 | [`evidence/gif/TC-G10-3.gif`](../evidence/gif/TC-G10-3.gif) (1.7 วิ · 428 KB) |  |  |
| 61 | TC-G11-1 | Must | ผ่าน | 4.6 | [`evidence/gif/TC-G11-1.gif`](../evidence/gif/TC-G11-1.gif) (3.7 วิ · 317 KB) |  |  |
| 62 | TC-G12-1 | Must | ผ่าน | 2.6 | [`evidence/gif/TC-G12-1.gif`](../evidence/gif/TC-G12-1.gif) (1.5 วิ · 221 KB) |  |  |
| 63 | TC-G12-2 | Must | ผ่าน | 3.2 | [`evidence/gif/TC-G12-2.gif`](../evidence/gif/TC-G12-2.gif) (3.7 วิ · 409 KB) |  |  |
| 64 | TC-G12-3 | Must | ไม่ผ่าน | 9.0 | [`evidence/gif/TC-G12-3.gif`](../evidence/gif/TC-G12-3.gif) (9.6 วิ · 1368 KB) | เว็บผิด | ไม่ผ่านเฉพาะ 'แสดง upstream-row' ทันทีหลัง RESET (0 แถว) · README กำหนด upstream-row 1 แถวต่อ upstream และ data-count นับตั้งแต่ reset จึงต้องมีแถว count 0 ตั้งแต่ต้น (รอบ D4 จัดเป็น 'แผนผิด' ซึ่งผิด · รีวิวไขว้ 15 ธ.ค. ชี้) · ไม่รั่วข้อมูล แถวขึ้นเองหลังคำตอบแรก · แก้แล้ว commit `35775c0` (`web/lib/telemetry.ts`: แสดง upstream ที่ตั้งค่าไว้ทุกตัวตั้งแต่ต้นด้วย `data-count=0` · `AI_UPSTREAMS`) · ตรวจซ้ำผ่าน: `e2e/results-retest-telemetry.json` · GIF `hw/evidence/gif/TC-G12-3-retest.gif` (`build-stamp` = `0a3a74a`) · รันทั้งชุดซ้ำ `e2e/results-postfix.json` ผ่าน 79 ยังไม่รัน 1 (TC-ART-1) |
| 65 | TC-G12-4 | Must | ผ่าน | 3.7 | [`evidence/gif/TC-G12-4.gif`](../evidence/gif/TC-G12-4.gif) (3.4 วิ · 410 KB) |  |  |
| 66 | TC-G12-5 | Should | ผ่าน | 5.0 | [`evidence/gif/TC-G12-5.gif`](../evidence/gif/TC-G12-5.gif) (5.1 วิ · 318 KB) |  |  |
| 67 | TC-AUTH-1 | Must | ผ่าน | 4.7 | [`evidence/gif/TC-AUTH-1.gif`](../evidence/gif/TC-AUTH-1.gif) (4.4 วิ · 824 KB) |  |  |
| 68 | TC-AUTH-2 | Must | ผ่าน | 1.4 | [`evidence/gif/TC-AUTH-2.gif`](../evidence/gif/TC-AUTH-2.gif) (1.2 วิ · 154 KB) |  |  |
| 69 | TC-SYS-1 | Must | ผ่าน | 2.9 | [`evidence/gif/TC-SYS-1.gif`](../evidence/gif/TC-SYS-1.gif) (3.6 วิ · 174 KB) |  |  |
| 70 | TC-OUT-1 | Must | ผ่าน | 3.7 | [`evidence/gif/TC-OUT-1.gif`](../evidence/gif/TC-OUT-1.gif) (4.4 วิ · 678 KB) |  |  |
| 71 | TC-DSP-1 | Must | ผ่าน | 2.4 | [`evidence/gif/TC-DSP-1.gif`](../evidence/gif/TC-DSP-1.gif) (2.1 วิ · 549 KB) |  |  |
| 72 | TC-RES-1 | Must | ผ่าน | 2.9 | [`evidence/gif/TC-RES-1.gif`](../evidence/gif/TC-RES-1.gif) (3.2 วิ · 560 KB) |  |  |
| 73 | TC-RES-2 | Should | ผ่าน | 18.8 | [`evidence/gif/TC-RES-2.gif`](../evidence/gif/TC-RES-2.gif) (2.0 วิ · 716 KB) |  |  |
| 74 | TC-TEL-1 | Must | ไม่ผ่าน | 4.0 | [`evidence/gif/TC-TEL-1.gif`](../evidence/gif/TC-TEL-1.gif) (4.9 วิ · 935 KB) | เว็บผิด | ไม่ผ่านเฉพาะ 'upstream-row 2 แถวก่อน RESUME' (0 แถวเพราะยังไม่มีคำตอบหลัง RESET) · สาเหตุเดียวกับ TC-G12-3 · แก้แล้ว commit `35775c0` (`web/lib/telemetry.ts`: แสดง upstream ที่ตั้งค่าไว้ทุกตัวตั้งแต่ต้นด้วย `data-count=0` · `AI_UPSTREAMS`) · ตรวจซ้ำผ่าน: `e2e/results-retest-telemetry.json` · GIF `hw/evidence/gif/TC-TEL-1-retest.gif` (`build-stamp` = `0a3a74a`) · รันทั้งชุดซ้ำ `e2e/results-postfix.json` ผ่าน 79 ยังไม่รัน 1 (TC-ART-1) |
| 75 | TC-LB-1 | Must | ผ่าน | 4.4 | [`evidence/gif/TC-LB-1.gif`](../evidence/gif/TC-LB-1.gif) (4.1 วิ · 1382 KB) |  |  |
| 76 | TC-FO-1 | Must | ผ่าน | 22.6 | [`evidence/gif/TC-FO-1.gif`](../evidence/gif/TC-FO-1.gif) (8.1 วิ · 2096 KB) |  |  |
| 77 | TC-SEC-1 | Should | ผ่าน | 4.1 | [`evidence/gif/TC-SEC-1.gif`](../evidence/gif/TC-SEC-1.gif) (4.1 วิ · 432 KB) |  |  |
| 78 | TC-API-1 | Must | ผ่าน | 4.2 | [`evidence/gif/TC-API-1.gif`](../evidence/gif/TC-API-1.gif) (3.2 วิ · 378 KB) |  |  |
| 79 | TC-BUG-1 | Should | ผ่าน | 4.7 | [`evidence/gif/TC-BUG-1.gif`](../evidence/gif/TC-BUG-1.gif) (5.2 วิ · 505 KB) |  |  |
| 80 | TC-ART-1 | Should | ผ่าน | 1.8 | [`evidence/gif/TC-ART-1.gif`](../evidence/gif/TC-ART-1.gif) (1.6 วิ · 652 KB) |  | รันแยกหลังจบระยะ M 2026-12-20 02:56 (`e2e/results-art.json`) |

## 4. Exit Criteria (TEST-PLAN หัวข้อ 4.2)

| # | เงื่อนไข | ค่าที่ต้องได้ | ผลจริง | สรุป |
|---|---|---|---|---|
| E1 | Must ผ่าน (BUG_MODE=0) | 100% (66 จาก 66) | 64 จาก 66 (97.0%) · ไม่ผ่าน: TC-G12-3 (เว็บผิด), TC-TEL-1 (เว็บผิด) | **ไม่ผ่าน (not met)** |
| E2 | Should ผ่าน · ข้อไม่ผ่านจัดสาเหตุครบ | ≥ 90% (≥ 13 จาก 14) | 14 จาก 14 (100.0%) · ยังไม่จัดสาเหตุ 0 ข้อ | ผ่าน (met) |
| E3 | ข้อบกพร่อง Critical/High ที่เปิด | 0 · Medium ≤ 2 | High/Critical 0 (—) · Medium 0 | ผ่าน (met) |
| E4 | ชุด 30 รายการจบครบ (TC-G1-3) | ≤ 15 วินาที | 2.4 วินาที | ผ่าน (met) |
| E5 | รัน 2 รอบติดกัน ผลรายข้อตรงกัน | 100% (flaky 0) | รอบ 1 กับรอบ 2 ต่างกัน 0 ข้อ จาก 80 | ผ่าน (met) |
| E6 | มีผลใน TEST-REPORT และมี GIF · GIF ≤ 20 วินาที | 100% | มีผล 80 จาก 80 · มี GIF 80 จาก 80 · GIF ยาวเกิน 20 วิ 0 ไฟล์ | ผ่าน (met) |
| E7 | FR (15) และ BR (16) มี Test Case ≥ 1 | 100% (31 จาก 31) | FR 15/15 · BR 16/16 | ผ่าน (met) |

**สรุป Exit Criteria:** ยังไม่ผ่าน: E1

GIF 80 ไฟล์ · รวม 46.1 MB (เพดาน 90 MB) · ใหญ่สุด 2173 KB (เพดาน 3 MB) · ยาวสุด 9.6 วินาที

### 4.1 Exit Criteria หลังแก้ `35775c0` (TC-G12-3 · TC-TEL-1)

รันทั้งชุดซ้ำเมื่อ 2026-12-16 14:06 (Asia/Bangkok) แบบไม่อัดวิดีโอ บน build `16bcdad` ตาม `build-stamp` (ทำไมไม่ใช่ commit ที่แก้: หัวข้อ 5 ข้อแรก) (`e2e/results-postfix.json`: ผ่าน 79 · ไม่ผ่าน 0 · ยังไม่รัน 1) · TC-ART-1 ใช้ผลรอบแยกหลังจบระยะ M · ตารางข้างบนคงผลรอบ D4 ไว้ตามที่รันจริง

| # | ผลจริงหลังแก้ | สรุป |
|---|---|---|
| E1 | 66 จาก 66 (100.0%) | ผ่าน (met) |
| E2 | 14 จาก 14 (100.0%) · ยังไม่จัดสาเหตุ 0 ข้อ | ผ่าน (met) |
| E4 | 2.3 วินาที | ผ่าน (met) |
| E5 | ข้อที่แก้ 2 ข้อ (TC-G12-3, TC-TEL-1) รันซ้ำใน `e2e/results-retest-telemetry.json` · ต่างจากรอบหลังแก้ 0 ข้อ | ผ่าน (met) |

E3 · E6 · E7 ไม่ขึ้นกับรอบที่รัน จึงใช้ผลตารางข้างบน (E3 ผ่าน · E6 ผ่าน · E7 ผ่าน) · ข้อที่แก้มี GIF รอบตรวจซ้ำ 2 จาก 2 ข้อ (`evidence/gif/TC-G12-3-retest.gif` · `evidence/gif/TC-TEL-1-retest.gif`)

**สรุป Exit Criteria หลังแก้:** ผ่านครบทุกข้อ

## 5. ข้อผิดพลาดของแผนและสิ่งที่สคริปต์ทำต่างจากแผน

- **จัดประเภทใหม่ · TC-G12-3 และ TC-TEL-1 (16 ธ.ค.):** รอบ D4 จัดเป็นแผนผิดโดยอ้าง DESIGN 6.5 (แถวมาจาก `upstream_stats` ที่ reset ล้าง) แต่ README หัวข้อ selector กำหนด `upstream-row` 1 แถวต่อ upstream และ `data-count` นับตั้งแต่ reset · ข้อผิดอยู่ที่ DESIGN และเว็บ ไม่ใช่แผน · แก้เว็บ `35775c0` แล้วรันซ้ำผ่านทั้ง 2 ข้อ (ข้อความ error รอบ D4 คือ 'upstream-row 0 แถวหลัง RESET' ตรงกับจุดที่แก้) · รันทั้งชุดซ้ำแบบไม่อัดวิดีโอบน image ที่มีการแก้นี้ (`build-stamp` ของรอบนี้เป็น `16bcdad` เพราะอ่าน HEAD จาก `.git` ที่ mount ไว้ · การแก้ทั้งหมดของ `35775c0` อยู่ใน working tree ก่อน build 14:05 และ commit ตามมา 14:19 · ข้อที่แก้ 2 ข้อจึงตรวจซ้ำอีกรอบบน `0a3a74a` ที่ commit แล้ว): ผ่าน 79 · ยังไม่รัน 1 (TC-ART-1) · ข้ออื่นผลเหมือนรอบ D4 ทุกข้อ (`e2e/results-postfix.json`)
- **แผนขาดขั้น · `DELAY(ms)` (TC-G5-4 ถึง TC-G5-6):** ก่อนเขียนชุดทดสอบได้ลองทำตามแผนตรงตัว (`docker compose -p cwn-a-e2e up -d --force-recreate mock-ai-0 mock-ai-1`) แล้วพบว่า IP ของ `mock-ai-0` กับ `mock-ai-1` สลับกัน (172.25.0.3 ↔ 172.25.0.4) และ nginx โหมดจำลอง resolve ชื่อ upstream ครั้งเดียวตอนเริ่ม งาน 4 รายการถัดมาจึงเป็น `ERROR` `data-attempts=3` `data-upstream="detect"` ทั้งหมด · สคริปต์จึงเพิ่ม `docker compose -p cwn-a-e2e restart nginx` หลัง recreate ทุกครั้ง (ใน `helpers.ts` ฟังก์ชัน `delay`) ทำให้ผลของ TC-G5-4..6 วัดกติกา G5 จริง ไม่ใช่ปัญหา IP · แผนควรเพิ่มขั้นนี้ใน `DELAY(ms)`
- **แผนขาดขั้น · `SEED` เกิน 200 รายการปกติ (TC-RES-2):** รอบลองแรก `SEED(staff1: 300 ไฟล์ · 10 ชุด)` ส่งติดกันแล้วชุดที่ 7 ได้ `429` เพราะ G6 (P + n > 200) ซึ่งเว็บทำถูก · จัดเป็นสคริปต์ผิดในรอบลองและแก้แล้ว: ก่อนส่งชุดที่ทำให้ยอดเกิน 200 สคริปต์รอจน `telemetry-pending` + 30 ≤ 200 (อ่านจาก `/telemetry` ด้วย `admin1`) ทุกชุดยังต้องได้ `201` เหมือนเดิม · แผนควรระบุการรอนี้
- **ส่วนที่สคริปต์ทำเพิ่มจากแผน (ไม่กระทบ assertion):** TC-FO-1 หลัง `docker compose start mock-ai-1` สั่ง `restart nginx` ด้วย (เหตุผลเดียวกับข้อ DELAY) · TC-LB-1 ตรวจเสริมนอกเบราว์เซอร์โดยอ่าน `hw/app/logs/nginx_access.log` ตามที่แผนเขียน (กรองเฉพาะบรรทัด `/v1/detect` ตั้งแต่เริ่มข้อ) · ไฟล์ภาพทั่วไปใช้ไบต์ JPEG 640 × 360 ไฟล์เดียวกันภายใต้ชื่อไฟล์ตามแผน (mock อ่านเฉพาะชื่อไฟล์ · TEST-DATA หัวข้อ 1) ส่วนไฟล์ G2 ใช้ไฟล์ขนาดตรงไบต์ที่ `make_fixtures.py` สร้าง
- **TC-G5-5 (60,000 ms ตรงตัว):** ผ่านทั้ง 2 รอบ (`OK` `data-original-status=OK` `data-attempts=1`) · แผนหัวข้อ 1.1 ระบุเองว่าเส้นระดับมิลลิวินาทีแข่งกันระหว่าง timeout ของ Dispatcher กับ NGINX ผลนี้จึงยืนยันได้แค่ว่าเว็บไม่ตัดที่ 60 วินาทีพอดีใน 2 รอบนี้
- **TC-ART-1 (รันแยก 20 ธ.ค. หลังจบระยะ M · `e2e/results-art.json` และรอบที่ 2 `e2e/results-art-run2.json`):** ผ่านทั้ง 2 รอบ · อ่าน `hw/results/train/` ที่ commit แล้ว และเทียบ sha256 ของไฟล์ทั้ง 3 กับค่า**ล่าสุด**ของไฟล์นั้นใน `evidence/live/heartbeat.jsonl` (branch `evidence-live` `a154443` · 910 บรรทัด) · ค่าที่อ่านได้: seed 4201905768 · 24 epoch · เทรน 10.5 นาที · `conf_threshold` 0.35 · `selected_checkpoint` best.pt epoch 23 เลือกบน Validation · split train 1,547 · val 486 · ไม่มี test · **แก้สคริปต์ก่อนรัน 2 จุด:** (1) รุ่นเดิมตรวจแค่ว่า sha256 ปรากฏที่ใดก็ได้ใน heartbeat จึงผ่านแม้ค่าล่าสุดเป็นค่าอื่น (ลองต่อบรรทัดค่า `000…` ของ `train-config.json` ท้าย heartbeat แล้วรุ่นเดิมยังผ่าน) · แก้ให้เทียบค่าล่าสุดตามกติกา README แล้วรุ่นใหม่ไม่ผ่านกับ heartbeat นั้น (2) เพิ่มการตรวจว่า `selected_checkpoint` ระบุ Validation ตามผลที่คาดในแผน · **ส่วนที่สคริปต์ไม่ได้ตรวจ:** "ไม่มีรายการของ Test Set หรือชุดวัดผลลับ" ตรวจครั้งเดียวด้วยสคริปต์นอก repository เพราะต้องใช้ชุดข้อมูลและชุดวัดผลลับบนเครื่องผู้สอบ: id และ sha256 ใน `split.json` ตรงกับโฟลเดอร์ `train/` (1,547) และ `valid/` (486) ของ soda-bottles v4 ครบทุกภาพ และ sha256 ของภาพชุดวัดผลลับอยู่ใน `split.json` 0 จาก 200 · โฟลเดอร์ `test/` ถูกลบตอนเตรียมข้อมูล จึงเทียบกับ Test Set ตรง ๆ ไม่ได้ ข้อสรุปว่าไม่มี Test Set อาศัยว่า split ทางการของ Roboflow ไม่ซ้อนกัน
- **GIF:** เริ่มที่เฟรมแรกที่ไม่ใช่หน้าว่าง (ขั้นเตรียมข้อมูลผ่าน API ไม่อยู่ใน GIF) และจบ 1.5 วินาทีหลังป้าย `rec-end` · Chromium ไม่ส่งเฟรมระหว่างที่หน้าว่างรอเตรียมข้อมูล และบางข้อที่เปลี่ยนหน้าเร็วมากเห็นเฉพาะหน้าสุดท้าย (เช่น TC-G10-1 เห็นเฉพาะ `/report` ที่เป็นผลของข้อ) · ไม่มี GIF ใดต้องเร่งความเร็วหรือตัดทิ้ง

## 6. วิธีรันซ้ำ

```bash
cd hw/app && cp .env.example .env && docker compose -p cwn-a-e2e up -d --build   # รอ /api/health = 200
cd ../test/e2e && npm ci && python fixtures/make_fixtures.py
npx playwright test                       # -> results.json + test-results/*/video.webm
python make_gifs.py                       # -> ../../evidence/gif/TC-*.gif
VIDEO=off RESULTS_JSON=results-run2.json npx playwright test   # รอบที่ 2 สำหรับ E5
# หัวข้อ 4.1 หลังแก้เว็บ (docker compose -p cwn-a-e2e up -d --build ใหม่ก่อน)
VIDEO=off RESULTS_JSON=results-postfix.json npx playwright test
RESULTS_JSON=results-retest-telemetry.json npx playwright test -g "TC-G12-3|TC-TEL-1" && python make_gifs.py results-retest-telemetry.json
# แล้วเปลี่ยนชื่อ GIF 2 ไฟล์นั้นเป็น ../../evidence/gif/<TC>-retest.gif (ไม่ทับ GIF ของรอบ D4)
# TC-ART-1 หลังจบระยะ M (อ่าน heartbeat จาก branch evidence-live: git fetch origin evidence-live)
RESULTS_JSON=results-art.json npx playwright test 05-art.spec.ts && python make_gifs.py results-art.json
VIDEO=off RESULTS_JSON=results-art-run2.json npx playwright test 05-art.spec.ts
python -X utf8 make_report.py             # -> ../TEST-REPORT.md
```
