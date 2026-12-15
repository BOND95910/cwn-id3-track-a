# TEST PLAN · CoolerCheck (ข้อ 10 · แทร็ก A) · ระยะ D2

**ระบบ:** CoolerCheck (ป้ายเครื่อง `hw-3a-omhr9x`)  
**อ้างอิง:** `docs/USER-STORIES.md` · `docs/REQUIREMENTS.md` (FR-01–FR-15 · G1–G12 · R1–R4) · `docs/DESIGN.md` หัวข้อ 6–7 · `docs/TEST-DATA.md` · `spec/10_coolercheck.md` หัวข้อ 5 และ 9 · `spec/README.md` (กติกากลาง · ระยะ D · D2a–D2d · D4a) · `test/CHARTERS.md` · `test/EXPLORATION.md`  
**ผู้เขียน:** Claude Code (Claude Opus 5.5 · บัญชี `yolo1`) · ผู้ตรวจไขว้ (D3) ต้องเป็น CLI ต่างค่าย

---

## 1. ขอบเขต สภาพแวดล้อม และข้อมูลทดสอบ

### 1.1 ขอบเขต

| อยู่ในขอบเขต | วิธี |
|---|---|
| เว็บโหมดจำลองทุกหน้า `/login` · `/submit` · `/results` · `/report` · `/telemetry` และ API ที่หน้าเว็บเรียก | Playwright ผ่าน `data-testid` และ `data-*` |
| กติกาเฉพาะโจทย์ R1–R4 ที่ค่าขอบ 3 จุดครบทุกเส้น และ G7 | ไฟล์จำลอง `a<cola>_f<fanta>_s<sprite>` |
| กติกากลาง G1–G12 ทุกข้อ (ข้อที่มีค่าขอบทดสอบ 3 จุด) | หน้าเว็บ + HTTP status ของ `POST /api/submit` และ `POST /api/items/<id>/override` |
| FR-01–FR-13 ทั้งหมด · FR-15 ส่วนที่มีในโหมดจำลอง (NGINX `least_conn` · Failover · Bearer key) | หน้าเว็บ · `upstream-row` · HTTP status |
| FR-14 (ผลการเทรน) | ตรวจไฟล์ที่ commit แล้วใน `hw/results/train/` (ข้อยกเว้นข้อ TC-ART-1 · ระดับ Should · ไม่ใช้เว็บโหมดจำลอง) |

| นอกขอบเขต E2E (ตรวจที่อื่น) | เหตุผล · ตรวจที่ |
|---|---|
| G5 จุด 60,001 ms แบบตรงมิลลิวินาที | นาฬิกาจริงแข่งกันระหว่าง timeout ของ Dispatcher กับ NGINX จึงไม่แน่นอน · ตรวจเสริมด้วย unit test นาฬิกาจำลองใน `web/lib` (NFR-08) · **ส่วนค่าขอบ 59 / 60 / 61 วินาที (60 ใช้ `MOCK_DELAY_MS=60000` ตรงตัว) ทดสอบแบบ E2E แล้วใน TC-G5-4 ถึง TC-G5-6** (หน่วงใน mock ระหว่างเตรียมข้อมูล ไม่อยู่ใน GIF) |
| NFR-01 p95 ≤ 1,000 ms · NFR-02 `status_agreement` ≥ 80.0 และ +5.0 · NFR-03 Failover บน GPU จริง | ระยะ C บนเครื่องเช่า (`summary.json` · `COMPARE.md` · `failover_timeline.json`) |
| เว็บที่เปิด `BUG_MODE=1` | ระยะ D5 · ใช้ Test Case ชุดเดียวกันนี้โดยไม่แก้ (ดู TC-BUG-1) |
| US-20 (Could · กรองรายการ `ALERT`) | ไม่มี `data-testid` บังคับ · ไม่อยู่ในรุ่นนี้ของแผน |

### 1.2 สภาพแวดล้อม

| เรื่อง | ค่า |
|---|---|
| URL | `http://127.0.0.1:3430` (โหมดจำลอง) |
| การเปิดระบบ | `cd hw/app && cp .env.example .env && docker compose up -d --build` → รอ `GET /api/health` = `200 {"status":"ok"}` (≤ 600 วินาที) |
| ค่า `.env` | `AI_MODE=mock` · `BUG_MODE=0` · `ENABLE_TEST_API=1` · `TEST_KEY=hw-test-key` · `MOCK_DELAY_MS=200` · `STUDENT_TAG=hw-3a-omhr9x` · ยกเว้น TC-G5-4 ถึง TC-G5-6 ที่เปลี่ยน `MOCK_DELAY_MS` ชั่วคราวด้วย `DELAY(ms)` แล้วคืนเป็น 200 ทันทีหลังจบข้อ (รันกลุ่มนี้เป็นกลุ่มสุดท้าย) |
| service | `web` · `db` · `nginx` · `mock-ai-0` (`:8101`) · `mock-ai-1` (`:8201`) |
| เครื่องมือ | Playwright (Chromium · viewport 1280 × 720 · บันทึกวิดีโอแล้วแปลง GIF) · Python Pillow สร้างไฟล์ทดสอบ (`test/e2e/fixtures/make_fixtures.py`) |
| ข้อยกเว้น TC-ART-1 | เป็น Test Case **เดียว** ที่ตรวจไฟล์ใน repository แทนเว็บโหมดจำลอง (ไม่ใช้ URL · Docker · `RESET` · บัญชีทดสอบ) · รัน**หลังจบระยะ M** (ไฟล์ผลเทรนถูก commit แล้ว) เมื่อใดก็ได้ในระยะ D โดยไม่ต้องเปิดระบบ · ไฟล์ถูกล็อก sha256 ใน `evidence/live/heartbeat.jsonl` จึงได้ผลเดิมทุกครั้ง |
| ก่อนทุก Test Case (ยกเว้น TC-ART-1) | `POST /api/test/reset` พร้อม header `X-Test-Key: hw-test-key` → ต้องได้ `200 {"ok":true}` (ล้างรายการ ผล รายงาน · Dispatcher ทำงาน · `data-seq` เริ่มที่ 0) |
| เวลา | ไม่รันช่วง 23:59:30–00:00:30 เวลาไทย (Asia/Bangkok) เพื่อให้วันของรายการและวันของ `/report` ตรงกันแน่นอน |
| GIF | เริ่มบันทึกหลังขั้นเตรียมข้อมูลจบ · ส่วนที่ทำในเบราว์เซอร์ ≤ 15 วินาที (ประมาณการอยู่ท้ายช่องขั้นตอน) → GIF ≤ 20 วินาที (D4a) · ข้อที่ผลหลักเป็น HTTP status ให้สคริปต์แสดงคำขอและคำตอบบนหน้าด้วย `page.setContent` ระหว่างบันทึก |

**บัญชีทดสอบ** (รหัสผ่านทุกบัญชี `Hw-test-pass` · ใช้ได้เฉพาะโหมดจำลอง · ไม่มี key หรือ token จริงในแผนนี้)

| ชื่อผู้ใช้ | บทบาท | หน่วยงาน | สิทธิ์ที่คาด |
|---|---|---|---|
| `staff1` | ผู้ส่งงาน (พนักงานขายเขตเหนือ) | `U1` | `/submit` · `/results` เฉพาะ `U1` |
| `staff2` | ผู้ส่งงาน (พนักงานขายเขตใต้) | `U2` | `/submit` · `/results` เฉพาะ `U2` |
| `reviewer1` | ผู้ตรวจทาน (หัวหน้าเขตขาย) | ทุกหน่วย | `/results` ทุกเขต + แก้ผล · `/report` + CSV |
| `admin1` | ผู้ดูแลระบบ (ไอที) | — | `/telemetry` อย่างเดียว |

### 1.3 ข้อมูลทดสอบ (ตาม `docs/TEST-DATA.md`)

| กลุ่ม | ชื่อไฟล์ | หมายเหตุ |
|---|---|---|
| ค่าขอบ R1–R4 · G7 · ค่าตั้งต้น | ตามตาราง TC-R1-1 ถึง TC-MOCK-1 เช่น `a3_f3_s3.jpg` · `a0_f0_s0_pri.jpg` · `a30_f15_s1.jpg` · `cooler.jpg` · เสริม `a5_f3_s1.jpg` | JPEG จริง 640 × 360 · mock อ่านแค่ชื่อไฟล์ · `T = cola + fanta + sprite` · `N = min(...)` |
| รายการปกติทั่วไป | `a8_f8_s8_<ป้าย>.jpg` (T 24 · N 8 → `OK`) | ป้ายต่อท้ายทำให้ `data-item` ไม่ซ้ำ เช่น `_g1-01` · `_n01` · `_u01` · `_lb01` · `_fo01` |
| รายการ `WARN` · `ALERT` · `INVALID` · `ERROR` สำหรับรายงาน | `a7_f6_s6_w<เลข>.jpg` (`WARN`) · `a3_f3_s3_a<เลข>.jpg` (`ALERT`) · `a0_f0_s0_i<เลข>.jpg` (`INVALID`) · `a8_f8_s8_poison<เลข>.jpg` (`ERROR`) | ใช้เตรียมข้อมูล G9–G11 |
| G2 ขนาด | `a8_f8_s8_5242879.jpg` · `a8_f8_s8_5242880.jpg` · `a8_f8_s8_5242881.jpg` (ขนาดไบต์ตามชื่อ · เติม `\x00` หลัง `FF D9`) | ยังเปิดเป็นภาพได้ |
| G2 ชนิด | `a8_f8_s8_fake.jpg` (ข้อความ `not an image`) · `a8_f8_s8_png.png` (PNG จริง) | ยืนยันว่าตรวจ magic bytes ไม่ใช่นามสกุล |
| G5 | `a8_f8_s8_ok.jpg` · `a8_f8_s8_fail2.jpg` · `a8_f8_s8_poison.jpg` | `fail2` → 500 สองครั้งแรก · `poison` → 500 ทุกครั้ง |
| G5 เส้นเวลา 60 วินาที | `a8_f8_s8_t59.jpg` · `a8_f8_s8_t60.jpg` · `a8_f8_s8_t61.jpg` คู่กับ `MOCK_DELAY_MS` = 59,000 · 60,000 · 61,000 | ชื่อไฟล์ไม่มี `poison`/`fail2` · mock หน่วงทุกคำขอเท่ากัน จึงใช้ไฟล์เดียวต่อข้อ |
| เหตุผลแก้ผล G8 (ภาษาอังกฤษ · นับ code point ชัด) | `shelf low` (9) · `shelf low!` (10) · `shelf low!!` (11) · `␣␣shelf low␣␣` (9 หลังตัดช่องว่าง) · `recount ok` (10) · `recount 2nd` (11) | ตาม EXPLORATION ข้อส่งต่อ 1 |

### 1.4 สัญลักษณ์ขั้นตอนที่ใช้ในตาราง

| สัญลักษณ์ | ความหมาย |
|---|---|
| `RESET` | `POST /api/test/reset` + `X-Test-Key: hw-test-key` → 200 (ทุก Test Case) |
| `PAUSE` · `RESUME` | `POST /api/test/dispatcher` body `{"paused": true}` · `{"paused": false}` → 200 (ไม่มีหน้าเว็บให้ควบคุม Dispatcher จึงใช้ Test API) |
| `SEED(u: ไฟล์)` | **เตรียมข้อมูลก่อนบันทึก:** ล็อกอินด้วย `POST /api/auth/login` เป็น `u` แล้ว `POST /api/submit` (multipart `files[]` · `urgent`) ทีละชุด ≤ 30 ไฟล์ → ต้องได้ 201 ทุกชุด |
| `SETTLE(n)` | **เตรียมข้อมูลก่อนบันทึก:** รอจนทั้ง n รายการมีสถานะสุดท้าย (เปิด `/report` ด้วย `reviewer1` ให้ `data-total` รวมทุกเขต = n) หมดเวลา 60 วินาที |
| `LOGIN(u)` | เปิด `/login` → กรอก `login-username` = u · `login-password` = `Hw-test-pass` → คลิก `login-submit` → รอ URL ไม่ใช่ `/login` (~2 วิ) |
| `SUBMIT(ไฟล์[, ด่วน])` | เปิด `/submit` → `submit-files`.setInputFiles(ไฟล์) → (ด่วน: ติ๊ก `submit-urgent`) → คลิก `submit-send` พร้อมดักคำตอบ `POST /api/submit` (~1–2 วิ) |
| `FINAL(item)` | ที่ `/results` รอ `result-row[data-item="item"]` มี `data-status` ∈ {`OK`,`WARN`,`ALERT`,`INVALID`,`ERROR`} หมดเวลา 10 วินาที (หน้ารีเฟรชเองทุก ≤ 2 วินาที ไม่ต้องกดรีโหลด) |
| `ROWS` | จำนวน `result-row` ใน `/results` |
| `DELAY(ms)` | **เตรียมข้อมูลก่อนบันทึก (เฉพาะ TC-G5-4 ถึง TC-G5-6):** แก้ `MOCK_DELAY_MS=<ms>` ใน `hw/app/.env` → `docker compose up -d --force-recreate mock-ai-0 mock-ai-1` → รอจน `GET /health` ของ `mock-ai-0` และ `mock-ai-1` (เรียกจาก container `web`) = 200 และ `GET /api/health` = 200 · หลังจบข้อทำ `DELAY(200)` แล้วรอ 10 วินาที (ให้ `fail_timeout=10s` ของ NGINX หมด) ก่อนข้อถัดไป |

---

## 2. ตาราง Test Case

### 2.1 Test Case ขั้นต่ำเฉพาะข้อ (หัวข้อ 9 ของโจทย์ · 20 ข้อ · รหัสเดิม) และส่วนเสริมของ R/G7/mock

ขั้นตอนร่วมของ 2.1 (ยกเว้นที่เขียนต่าง): `RESET` → `LOGIN(staff1)` → `SUBMIT([ไฟล์ 1 ไฟล์])` → `FINAL(ไฟล์)` (~6 วิ) · ผลที่คาดทุกข้อมี `ROWS` = 1 · `data-unit="U1"` · `data-urgent="false"` · `data-attempts="1"` · `data-original-status` = `data-status`

| รหัส | ชื่อ | อ้างอิง | ระดับ | ขั้นตอน | ข้อมูล | ผลที่คาด |
|---|---|---|---|---|---|---|
| TC-R1-1 | R1 สต็อกรวมต่ำกว่าเส้น 10 (T 9) | FR-05 · FR-06 · R1 · US-08 | Must | `RESET` → `LOGIN(staff1)` → `SUBMIT` → `FINAL` (~6 วิ) | `a3_f3_s3.jpg` (T 9 · N 3) | `result-row[data-item="a3_f3_s3.jpg"]` `data-status="ALERT"` |
| TC-R1-2 | R1 เท่ากับเส้น 10 (T 10) | FR-05 · R1 · US-08 | Must | ขั้นตอนร่วม (~6 วิ) | `a4_f3_s3.jpg` (T 10 · N 3) | `data-status="WARN"` |
| TC-R1-3 | R1 สูงกว่าเส้น 10 (T 11) | FR-05 · R1 · US-08 | Must | ขั้นตอนร่วม (~6 วิ) | `a5_f3_s3.jpg` (T 11 · N 3) | `data-status="WARN"` |
| TC-R1-4 | R1 ต่ำกว่าเส้น 20 (T 19) | FR-05 · R1 · US-08 | Must | ขั้นตอนร่วม (~6 วิ) | `a7_f6_s6.jpg` (T 19 · N 6) | `data-status="WARN"` |
| TC-R1-5 | R1 เท่ากับเส้น 20 (T 20) | FR-05 · R1 · US-08 | Must | ขั้นตอนร่วม (~6 วิ) | `a8_f6_s6.jpg` (T 20 · N 6) | `data-status="OK"` |
| TC-R1-6 | R1 สูงกว่าเส้น 20 (T 21) | FR-05 · R1 · US-08 | Must | ขั้นตอนร่วม (~6 วิ) | `a9_f6_s6.jpg` (T 21 · N 6) | `data-status="OK"` |
| TC-R2-1 | R2 ยี่ห้อหมด (N 0) | FR-05 · R2 · US-09 | Must | ขั้นตอนร่วม (~6 วิ) | `a12_f12_s0.jpg` (T 24 · N 0) | `data-status="ALERT"` |
| TC-R3-1 | R3 ใกล้หมด N 1 (เส้น N = 1 ของ R2 ด้วย) | FR-05 · R3 · R2 · US-10 | Must | ขั้นตอนร่วม (~6 วิ) | `a12_f12_s1.jpg` (T 25 · N 1) | `data-status="WARN"` |
| TC-R3-2 | R3 ใกล้หมด N 2 (ต่ำกว่าเส้น N = 3) | FR-05 · R3 · US-10 | Must | ขั้นตอนร่วม (~6 วิ) | `a12_f12_s2.jpg` (T 26 · N 2) | `data-status="WARN"` |
| TC-R3-3 | R3 เท่ากับเส้น N = 3 | FR-05 · R3 · US-10 | Must | ขั้นตอนร่วม (~6 วิ) | `a12_f12_s3.jpg` (T 27 · N 3) | `data-status="OK"` |
| TC-R3-4 | R3 สูงกว่าเส้น N = 3 | FR-05 · R3 · US-10 | Must | ขั้นตอนร่วม (~6 วิ) | `a12_f12_s4.jpg` (T 28 · N 4) | `data-status="OK"` |
| TC-R4-1 | R4 ภาพว่าง T 0 | FR-05 · R4 · G7 · US-11 | Must | ขั้นตอนร่วม (~6 วิ) | `a0_f0_s0.jpg` (T 0) | `data-status="INVALID"` |
| TC-R4-2 | R4 เท่ากับเส้นล่าง T 1 | FR-05 · R4 · R1 · R2 · US-11 | Must | ขั้นตอนร่วม (~6 วิ) | `a1_f0_s0.jpg` (T 1 · N 0) | `data-status="ALERT"` (R1 · R2 ไม่ใช่ `INVALID`) |
| TC-R4-3 | R4 สูงกว่าเส้นล่าง T 2 | FR-05 · R4 · R1 · R2 · US-11 | Must | ขั้นตอนร่วม (~6 วิ) | `a1_f1_s0.jpg` (T 2 · N 0) | `data-status="ALERT"` |
| TC-R4-4 | R4 ต่ำกว่าเส้นบน T 44 | FR-05 · R4 · US-11 | Must | ขั้นตอนร่วม (~6 วิ) | `a20_f18_s6.jpg` (T 44 · N 6) | `data-status="OK"` |
| TC-R4-5 | R4 เท่ากับเส้นบน T 45 | FR-05 · R4 · US-11 | Must | ขั้นตอนร่วม (~6 วิ) | `a20_f19_s6.jpg` (T 45 · N 6) | `data-status="OK"` |
| TC-R4-6 | R4 สูงกว่าเส้นบน T 46 | FR-05 · R4 · US-11 | Must | ขั้นตอนร่วม (~6 วิ) | `a20_f20_s6.jpg` (T 46 · N 6) | `data-status="INVALID"` |
| TC-PRI-1 | G7 R2 (`ALERT`) ชน R4 (`INVALID`) | FR-05 · G7 · R2 · R4 · US-11 | Must | ขั้นตอนร่วม (~6 วิ) | `a0_f0_s0` (ไฟล์ `a0_f0_s0_pri.jpg` · T 0 · N 0) | `data-status="INVALID"` (G7) |
| TC-PRI-2 | G7 R3 (`WARN`) ชน R4 (`INVALID`) | FR-05 · G7 · R3 · R4 · US-11 | Must | ขั้นตอนร่วม (~6 วิ) | `a30_f15_s1.jpg` (T 46 · N 1) | `data-status="INVALID"` (G7) |
| TC-MOCK-1 | ชื่อไฟล์ไม่ตรงรูปแบบใช้ค่าตั้งต้น | FR-12 · FR-05 · R1 · US-08 | Must | ขั้นตอนร่วม (~6 วิ) | `cooler.jpg` (→ `a8_f8_s8` · T 24 · N 8) | `data-status="OK"` (ค่าตั้งต้น `a8_f8_s8`) |
| TC-PRI-3 | G7 R1 (`ALERT`) ชน R3 (`WARN`) ไม่ลดระดับ | FR-05 · G7 · R1 · R3 · US-11 | Must | ขั้นตอนร่วม (~6 วิ) | `a5_f3_s1.jpg` (T 9 · N 1) | `data-status="ALERT"` |
| TC-MOCK-2 | mock อ่านข้อความต่อท้ายได้ และค่าเกิน 999 ใช้ค่าตั้งต้น | FR-12 · FR-05 | Should | `RESET` → `LOGIN(staff1)` → `SUBMIT([2 ไฟล์])` → `FINAL` ทั้ง 2 (~6 วิ) | `a12_f12_s0_x.jpg` · `a1000_f8_s8.jpg` | `a12_f12_s0_x.jpg` → `data-status="ALERT"` (อ่าน 12,12,0) · `a1000_f8_s8.jpg` → `data-status="OK"` (ค่าตั้งต้น ไม่ใช่ `INVALID` จาก T 1016) |

### 2.2 กติกากลาง G1–G12

| รหัส | ชื่อ | อ้างอิง | ระดับ | ขั้นตอน | ข้อมูล | ผลที่คาด |
|---|---|---|---|---|---|---|
| TC-G1-1 | G1 ชุดว่าง 0 รายการถูกปฏิเสธ | FR-02 · G1 · US-02 | Must | `RESET` → `LOGIN(staff1)` → เปิด `/submit` ไม่เลือกไฟล์ → คลิก `submit-send` → เปิด `/results` (~5 วิ) | 0 ไฟล์ | `submit-error` แสดงข้อความ · ถ้ามีคำขอ `POST /api/submit` ต้องได้ 400 · `ROWS` = 0 |
| TC-G1-2 | G1 เส้นล่าง 1 รายการรับ | FR-02 · FR-03 · G1 · US-02 | Should | `RESET` → `LOGIN(staff1)` → `SUBMIT` → `FINAL` (~6 วิ) | `a8_f8_s8_g1-01.jpg` | `POST /api/submit` = 201 · `ROWS` = 1 · `data-status="OK"` |
| TC-G1-3 | G1 เท่ากับเส้นบน 30 รายการรับ และจบเร็ว | FR-02 · FR-03 · G1 · US-02 · US-18 · NFR-04 | Must | `RESET` → `LOGIN(staff1)` → `SUBMIT(30 ไฟล์)` → รอทุกแถวมีสถานะสุดท้าย (~10 วิ) | `a8_f8_s8_g1-01.jpg` … `a8_f8_s8_g1-30.jpg` | `POST /api/submit` = 201 · ไม่มี `submit-error` · `ROWS` = 30 ทุกแถว `data-unit="U1"` · ทั้ง 30 แถว `data-status="OK"` ภายใน 15 วินาทีหลังกดส่ง (เพดาน NFR-04 คือ 60) |
| TC-G1-4 | G1 สูงกว่าเส้นบน 31 รายการปฏิเสธทั้งชุด | FR-02 · G1 · US-02 | Must | `RESET` → `LOGIN(staff1)` → `SUBMIT(31 ไฟล์)` → เปิด `/results` (~6 วิ) | `a8_f8_s8_g1-01.jpg` … `a8_f8_s8_g1-31.jpg` | `POST /api/submit` = 400 · `submit-error` แสดง · `ROWS` = 0 |
| TC-G2-1 | G2 ขนาดพอดี 5,242,880 ไบต์รับ | FR-02 · G2 · US-03 | Must | `RESET` → `LOGIN(staff1)` → `SUBMIT` → `FINAL` (~7 วิ) | `a8_f8_s8_5242880.jpg` (5,242,880 ไบต์) | 201 · ไม่มี `submit-error` · `ROWS` = 1 · `data-status="OK"` |
| TC-G2-2 | G2 เกิน 1 ไบต์ (5,242,881) ปฏิเสธทั้งชุด | FR-02 · G2 · US-03 | Must | `RESET` → `LOGIN(staff1)` → `SUBMIT([ไฟล์ใหญ่, ไฟล์ปกติ])` → เปิด `/results` (~7 วิ) | `a8_f8_s8_5242881.jpg` + `a8_f8_s8_ok.jpg` | 400 · `submit-error` แสดง · `ROWS` = 0 (ไฟล์ปกติในชุดก็ไม่ถูกบันทึก) |
| TC-G2-3 | G2 ไม่ใช่ภาพ (นามสกุล .jpg) ปฏิเสธทั้งชุด | FR-02 · G2 · US-03 | Must | `RESET` → `LOGIN(staff1)` → `SUBMIT([ไฟล์ปลอม, ไฟล์ปกติ])` → เปิด `/results` (~6 วิ) | `a8_f8_s8_fake.jpg` (ข้อความ) + `a8_f8_s8_ok.jpg` | 400 · `submit-error` แสดง · `ROWS` = 0 |
| TC-G2-4 | G2 PNG จริง และ 5,242,879 ไบต์รับ | FR-02 · G2 · US-03 | Should | `RESET` → `LOGIN(staff1)` → `SUBMIT([2 ไฟล์])` → `FINAL` ทั้ง 2 (~7 วิ) | `a8_f8_s8_png.png` + `a8_f8_s8_5242879.jpg` | 201 · `ROWS` = 2 · ทั้งคู่ `data-status="OK"` |
| TC-G3-1 | G3 ชุดด่วน 4 รายการรับ | FR-02 · FR-03 · G3 · US-04 | Should | `RESET` → `LOGIN(staff1)` → `SUBMIT(4 ไฟล์, ด่วน)` → `FINAL` (~6 วิ) | `a8_f8_s8_u1.jpg` … `a8_f8_s8_u4.jpg` | 201 · `ROWS` = 4 · ทุกแถว `data-urgent="true"` และ `data-status="OK"` |
| TC-G3-2 | G3 ชุดด่วนเท่ากับเส้น 5 รายการรับ | FR-02 · FR-03 · G3 · US-04 | Must | `RESET` → `LOGIN(staff1)` → `SUBMIT(5 ไฟล์, ด่วน)` → `FINAL` (~6 วิ) | `a8_f8_s8_u1.jpg` … `a8_f8_s8_u5.jpg` | 201 · ไม่มี `submit-error` · `ROWS` = 5 · ทุกแถว `data-urgent="true"` |
| TC-G3-3 | G3 ชุดด่วน 6 รายการปฏิเสธทั้งชุด | FR-02 · G3 · US-04 | Must | `RESET` → `LOGIN(staff1)` → `SUBMIT(6 ไฟล์, ด่วน)` → เปิด `/results` (~6 วิ) | `a8_f8_s8_u1.jpg` … `a8_f8_s8_u6.jpg` | 400 · `submit-error` แสดง · `ROWS` = 0 |
| TC-G3-4 | G3 ใช้กับชุดด่วนเท่านั้น (ชุดปกติ 6 รายการรับ) | FR-02 · G3 · G1 · US-04 | Should | `RESET` → `LOGIN(staff1)` → `SUBMIT(6 ไฟล์)` ไม่ติ๊กด่วน → `FINAL` (~6 วิ) | `a8_f8_s8_u1.jpg` … `a8_f8_s8_u6.jpg` | 201 · `ROWS` = 6 · ทุกแถว `data-urgent="false"` |
| TC-G4-1 | G4 ลำดับ 4 : 1 ขณะมีปกติรอ (ด่วนติดกัน 3 → ด่วนต่อได้ · 4 → ต้องปกติ) | FR-04 · G4 · US-05 | Must | `RESET` → `PAUSE` → `LOGIN(staff1)` → `SUBMIT(ปกติ 10)` → `SUBMIT(ด่วน 5, ด่วน)` → `SUBMIT(ด่วน 5, ด่วน)` → `RESUME` → รอ 20 แถวมี `data-seq` (~13 วิ) | ปกติ `a8_f8_s8_n01..n10.jpg` · ด่วน `a8_f8_s8_u01..u05.jpg` และ `a8_f8_s8_u06..u10.jpg` | เรียงตาม `data-seq`: 1–4 = `u01–u04` · 5 = `n01` · 6–9 = `u05–u08` · 10 = `n02` · 11–12 = `u09–u10` · 13–20 = `n03–n10` · ไม่มี `data-urgent="true"` ติดกันเกิน 4 ขณะมีปกติรอ · `data-seq` ของด่วนทุกแถว < ของ `n03` · ในกลุ่มเดียวกันเรียงตามเวลาที่รับ |
| TC-G4-2 | G4 ไม่มีปกติรอ → ด่วนติดกันเกิน 4 ได้ | FR-04 · G4 · US-05 | Must | `RESET` → `PAUSE` → `LOGIN(staff1)` → `SUBMIT(ด่วน 5, ด่วน)` → `SUBMIT(ด่วน 1, ด่วน)` → `RESUME` → รอ 6 แถวมี `data-seq` (~9 วิ) | `a8_f8_s8_u01..u05.jpg` + `a8_f8_s8_u06.jpg` | `data-seq` 1–6 = `u01–u06` ตามลำดับ (ด่วนติดกัน 6 รายการ) · ทุกแถว `data-status="OK"` |
| TC-G5-1 | G5 ล้มเหลว 2 ครั้งแล้วครั้งที่ 3 สำเร็จ | FR-04 · FR-12 · G5 · US-07 | Must | `RESET` → `LOGIN(staff1)` → `SUBMIT` → `FINAL` (~7 วิ) | `a8_f8_s8_fail2.jpg` | `data-status="OK"` · `data-original-status="OK"` · `data-attempts="3"` |
| TC-G5-2 | G5 ล้มเหลวครบ 3 ครั้ง → `ERROR` ไม่มีครั้งที่ 4 · รายการอื่นไม่ถูกรอ | FR-04 · FR-12 · G5 · US-07 | Must | `RESET` → `LOGIN(staff1)` → `SUBMIT([ok, poison])` → `FINAL` ทั้ง 2 → รออีก 3 วินาที อ่านค่าซ้ำ (~10 วิ) | `a8_f8_s8_ok.jpg` + `a8_f8_s8_poison.jpg` | `poison` → `data-status="ERROR"` · `data-attempts="3"` ทั้งตอนแรกและหลังรอ 3 วินาที (ไม่เป็น 4) · `ok` → `data-status="OK"` `data-attempts="1"` |
| TC-G5-3 | G5 ส่งรายการที่ `ERROR` ใหม่ได้เป็นรายการใหม่ | FR-02 · G5 · US-07 | Should | `RESET` → `SEED(staff1: a8_f8_s8_poison.jpg)` → รอ `ERROR` → `LOGIN(staff1)` → `SUBMIT(ไฟล์เดิม)` → รอแถวบนสุดมีสถานะสุดท้าย (~8 วิ) | `a8_f8_s8_poison.jpg` | 201 · `ROWS` = 2 · แถวบนสุด (ใหม่) `data-status="ERROR"` `data-attempts="3"` · แถวเดิมยัง `ERROR` `data-attempts="3"` |
| TC-G5-4 | G5 เส้นเวลา: ตอบครบที่ 59 วินาที → สำเร็จ | FR-04 · FR-12 · G5 · US-07 | Must | **ก่อนบันทึก:** `DELAY(59000)` → `RESET` → `SEED(staff1: a8_f8_s8_t59.jpg)` → รอจนแถวมีสถานะสุดท้ายผ่าน `SETTLE(1)` (≈ 60 วินาที · หมดเวลา 120) · **บันทึก:** `LOGIN(staff1)` → `/results` อ่านแถว (~5 วิ) · หลังจบ `DELAY(200)` | `a8_f8_s8_t59.jpg` · `MOCK_DELAY_MS=59000` (ห่างเส้น 60 วินาที 1 วินาที) | `result-row[data-item="a8_f8_s8_t59.jpg"]` `data-status="OK"` · `data-original-status="OK"` · `data-attempts="1"` (ไม่ถูกนับเป็นความล้มเหลว) · `data-request-id` ตรง `^[0-9a-f]{32}$` |
| TC-G5-5 | G5 เส้นเวลา: ตอบครบที่วินาทีที่ 60 (ไม่เกิน 60.0 วินาที) → สำเร็จ | FR-04 · FR-12 · G5 · US-07 | Must | **ก่อนบันทึก:** `DELAY(60000)` → `RESET` → `SEED(staff1: a8_f8_s8_t60.jpg)` → `SETTLE(1)` (≈ 60 วินาที · หมดเวลา 120) · **บันทึก:** `LOGIN(staff1)` → `/results` อ่านแถว (~5 วิ) · หลังจบ `DELAY(200)` | `a8_f8_s8_t60.jpg` · `MOCK_DELAY_MS=60000` ตรงตัว = ตอบครบที่ 60 วินาทีพอดี (ถ้าเว็บหมดเวลาที่ 60 วินาทีพอดีแล้วนับเป็นล้มเหลว นั่นคือเว็บผิด · D4 ต้องรายงาน ไม่ใช่เหตุให้เลื่อนข้อมูลทดสอบ) | `data-status="OK"` · `data-original-status="OK"` · `data-attempts="1"` ตาม REQUIREMENTS แถว G5: ตอบครบที่ 60 → สำเร็จ (เส้น 60 วินาทีรวมค่าเท่ากับเส้นเป็น "สำเร็จ") |
| TC-G5-6 | G5 เส้นเวลา: ตอบครบที่ 61 วินาที → ไม่สำเร็จ ครบ 3 ครั้ง → `ERROR` | FR-04 · FR-12 · G5 · US-07 | Must | **ก่อนบันทึก:** `DELAY(61000)` → `RESET` → `SEED(staff1: a8_f8_s8_t61.jpg)` → `SETTLE(1)` (ล้มเหลว 3 ครั้ง × timeout 60 วินาที ≈ 180–190 วินาที · หมดเวลา 240) · **บันทึก:** `LOGIN(staff1)` → `/results` อ่านแถว → รอ 3 วินาที อ่านซ้ำ (~8 วิ) · หลังจบ `DELAY(200)` + รอ 10 วินาที | `a8_f8_s8_t61.jpg` · `MOCK_DELAY_MS=61000` (เกินเส้น 1 วินาที) | `data-status="ERROR"` · `data-original-status="ERROR"` · `data-attempts="3"` ทั้งสองครั้งที่อ่าน (ไม่มีครั้งที่ 4) · ไม่มีสถานะ `OK` ทั้งที่ mock ตอบ 200 ในที่สุด (คำตอบหลัง 60 วินาทีถูกทิ้ง) |
| TC-G6-1 | G6 ต่ำกว่าเส้น P + n = 199 รับ | FR-02 · FR-03 · G6 · US-06 | Must | `RESET` → `PAUSE` → `SEED(staff1: ปกติ 99)` · `SEED(staff2: ปกติ 99)` (P = 198) → `LOGIN(staff1)` → `SUBMIT(1 ไฟล์)` → เปิด `/results` (~6 วิ) | `a8_f8_s8_p001..p099.jpg` ของแต่ละบัญชี · ไฟล์ที่ส่ง `a8_f8_s8_g6.jpg` | 201 · ไม่มี `submit-error` · แถว `a8_f8_s8_g6.jpg` `data-status="QUEUED"` `data-seq=""` · `ROWS` (U1) = 100 |
| TC-G6-2 | G6 เท่ากับเส้น P + n = 200 รับ | FR-02 · FR-03 · G6 · US-06 | Must | `RESET` → `PAUSE` → `SEED(staff1: 100)` · `SEED(staff2: 99)` (P = 199) → `LOGIN(staff1)` → `SUBMIT(1 ไฟล์)` → เปิด `/results` (~6 วิ) | เหมือน TC-G6-1 | 201 · ไม่มี `submit-error` · แถว `a8_f8_s8_g6.jpg` `data-status="QUEUED"` · `ROWS` (U1) = 101 |
| TC-G6-3 | G6 สูงกว่าเส้น P + n = 201 → 429 + `Retry-After: 60` ทั้งระบบ | FR-02 · FR-09 · G6 · US-06 | Must | `RESET` → `PAUSE` → `SEED(staff1: 100)` · `SEED(staff2: 100)` (P = 200) → `LOGIN(staff1)` → `SUBMIT(1 ไฟล์)` → เปิด `/results` → `LOGIN(admin1)` เปิด `/telemetry` (~10 วิ) | ไฟล์ที่ส่ง `a8_f8_s8_g6.jpg` | `POST /api/submit` = 429 และ header `Retry-After: 60` · `submit-error` แสดง · ไม่มีแถว `a8_f8_s8_g6.jpg` · `ROWS` (U1) = 100 · `telemetry-pending` = 200 |
| TC-G6-4 | G6 ชุดด่วนไม่ถูกนับและไม่ถูกปฏิเสธ | FR-02 · FR-09 · G6 · G3 · US-06 · US-04 | Must | `RESET` → `PAUSE` → `SEED` ให้ P = 200 (เหมือน TC-G6-3) → `LOGIN(staff1)` → `SUBMIT(ด่วน 5, ด่วน)` → `LOGIN(admin1)` เปิด `/telemetry` (~10 วิ) | `a8_f8_s8_u1.jpg` … `a8_f8_s8_u5.jpg` | 201 · ไม่มี `submit-error` · 5 แถวใหม่ `data-urgent="true"` · `telemetry-pending` = 200 (ไม่รวมด่วน) |
| TC-G6-5 | G6 สูตร `Retry-After` เส้นกลุ่มละ 8 (208 · 209 · 216 · 217) | FR-02 · G6 · US-06 | Must | `RESET` → `PAUSE` → `SEED` ให้ P = 200 (เหมือน TC-G6-3) → `LOGIN(staff1)` → `SUBMIT(8)` → `SUBMIT(9)` → `SUBMIT(16)` → `SUBMIT(17)` ทุกครั้งดักคำตอบ `POST /api/submit` (~12 วิ) | `a8_f8_s8_r01..r17.jpg` (ใช้ 8 · 9 · 16 · 17 ไฟล์แรก) | ทั้ง 4 ครั้ง = 429 · header `Retry-After` = `60` (P + n 208 → ⌈8 ÷ 8⌉ × 60) · `120` (209 → ⌈9 ÷ 8⌉) · `120` (216 → ⌈16 ÷ 8⌉ · ท้ายกลุ่มที่ 2) · `180` (217 → ⌈17 ÷ 8⌉) · `submit-error` แสดงทุกครั้ง · `ROWS` (U1) = 100 คงเดิม · `telemetry-pending` (ผ่าน `admin1` หลังจบ ไม่อยู่ใน GIF) = 200 |
| TC-G8-1 | G8 เหตุผล 9 ตัวอักษรถูกปฏิเสธ | FR-07 · G8 · US-13 | Must | `RESET` → `SEED(staff1: a7_f6_s6.jpg)` → `SETTLE(1)` → `LOGIN(reviewer1)` → `/results` คลิก `override-open` ของแถว → `override-status` = `OK` · `override-reason` = เหตุผล → `override-submit` (~8 วิ) | `a7_f6_s6.jpg` (`WARN`) · เหตุผล `shelf low` (9) | `POST /api/items/<id>/override` = 400 · `override-error` แสดง · แถว `data-status="WARN"` · `data-original-status="WARN"` |
| TC-G8-2 | G8 เหตุผล 10 ตัวอักษรรับ เก็บสถานะเดิม | FR-07 · G8 · US-13 | Must | เหมือน TC-G8-1 (~8 วิ) | เหตุผล `shelf low!` (10) | 2xx · ไม่มี `override-error` · แถว `data-status="OK"` · `data-original-status="WARN"` |
| TC-G8-3 | G8 เหตุผล 11 ตัวอักษรรับ | FR-07 · G8 · US-13 | Must | เหมือน TC-G8-1 (~8 วิ) | เหตุผล `shelf low!!` (11) | 2xx · แถว `data-status="OK"` · `data-original-status="WARN"` |
| TC-G8-4 | G8 นับหลังตัดช่องว่างหัวท้าย | FR-07 · G8 · US-13 | Should | เหมือน TC-G8-1 (~8 วิ) | เหตุผล `␣␣shelf low␣␣` (13 ก่อนตัด · 9 หลังตัด) | 400 · `override-error` แสดง · แถว `data-status="WARN"` |
| TC-G8-5 | G8 เฉพาะผู้ตรวจทาน: `staff1` ไม่เห็นปุ่ม · `staff1`/`admin1` เรียก API ได้ 403 | FR-07 · FR-10 · G8 · G12 · US-13 | Must | `RESET` → `SEED(staff1: a7_f6_s6.jpg)` → `SETTLE(1)` → `LOGIN(staff1)` → `/results` นับ `override-open` → (ในหน้า) `POST /api/items/<id>/override` ด้วย session `staff1` แล้ว `admin1` (id จากคำตอบ `SEED`) → `LOGIN(reviewer1)` เปิด `/results` (~12 วิ) | เหตุผล `shelf low!!` · status `OK` | `override-open` ของ `staff1` = 0 · คำขอของ `staff1` = 403 · ของ `admin1` = 403 · `reviewer1` เห็นแถว `data-status="WARN"` `data-original-status="WARN"` (ไม่ถูกแก้) |
| TC-G8-6 | G8 แก้ซ้ำ 2 ครั้ง สถานะเดิมยังเป็นค่าก่อนแก้ครั้งแรก | FR-07 · G8 · US-13 · NFR-06 | Should | เหมือน TC-G8-1 แล้วแก้ครั้งที่ 2 ในแถวเดิม (~12 วิ) | ครั้งที่ 1 `OK` + `shelf low!` · ครั้งที่ 2 `ALERT` + `recount 2nd` | หลังครั้งที่ 2 `data-status="ALERT"` · `data-original-status="WARN"` (ไม่เปลี่ยนเป็น `OK`) |
| TC-G9-1 | G9 ตัวหารเป็น 0 แสดง `NA` · ไม่นับ `INVALID`/`ERROR` | FR-08 · G9 · G10 · US-14 | Must | `RESET` → `SEED(staff1: 2 ไฟล์)` → `SETTLE(2)` → `LOGIN(reviewer1)` → `/report` (~5 วิ) | `a0_f0_s0_i001.jpg` (`INVALID`) · `a8_f8_s8_poison001.jpg` (`ERROR`) | `report-row[data-unit="U1"]`: `data-total="2"` · `data-n-invalid="1"` · `data-n-error="1"` · `data-ok-rate="NA"` · `data-alert="none"` · `report-row[data-unit="U2"]`: `data-total="0"` · `data-ok-rate="NA"` |
| TC-G9-2 | G9 ปัดครึ่งขึ้น 6.25 → 6.3 | FR-08 · G9 · G10 · US-14 | Must | `RESET` → `SEED(staff1: 16 ไฟล์)` → `SETTLE(16)` → `LOGIN(reviewer1)` → `/report` (~5 วิ) | 1 `OK` (`a8_f8_s8_ok001.jpg`) + 15 `WARN` (`a7_f6_s6_w001..w015.jpg`) | U1 `data-ok-rate="6.3"` · `data-alert="red"` · `data-n-ok="1"` · `data-n-warn="15"` · `data-total="16"` |
| TC-G9-3 | G9 ใช้สถานะหลังแก้ · `total` ไม่เปลี่ยน | FR-07 · FR-08 · G9 · G8 · US-14 · US-13 | Must | `RESET` → `SEED(staff1: 7 ไฟล์)` → `SETTLE(7)` → `LOGIN(reviewer1)` → `/report` อ่านค่า → `/results` แก้ `a7_f6_s6_w001.jpg` เป็น `OK` → `/report` อ่านค่าอีกครั้ง (~13 วิ) | 3 `OK` + 2 `WARN` + `a0_f0_s0_i001.jpg` + `a8_f8_s8_poison001.jpg` · เหตุผล `recount ok` (10) | ก่อนแก้ U1 `data-ok-rate="60.0"` `data-alert="none"` `data-total="7"` · หลังแก้ `data-ok-rate="80.0"` `data-n-ok="4"` `data-n-warn="1"` `data-n-invalid="1"` `data-n-error="1"` `data-total="7"` |
| TC-G9-4 | G9 วันของรายการ: `report-date` ค่าเริ่มต้นวันนี้ (Asia/Bangkok) · วันอื่นไม่มีรายการ | FR-08 · G9 · US-14 | Should | `RESET` → `SEED(staff1: 1 ไฟล์)` → `SETTLE(1)` → `LOGIN(reviewer1)` → `/report` อ่าน `report-date` → เปลี่ยนเป็นเมื่อวาน (~7 วิ) | `a8_f8_s8_ok001.jpg` · วันนี้คิดด้วย `Intl` timeZone `Asia/Bangkok` | `report-date` = วันนี้ (YYYY-MM-DD ไทย) · U1 `data-total="1"` `data-ok-rate="100.0"` · หลังเลือกเมื่อวาน U1 และ U2 `data-total="0"` `data-ok-rate="NA"` |
| TC-G10-1 | G10 ต่ำกว่าเกณฑ์ 0.1 (59.9) → แดง | FR-08 · G10 · G9 · US-14 | Must | `RESET` → `SEED(staff1: 137 ไฟล์ · 5 ชุด)` → `SETTLE(137)` → `LOGIN(reviewer1)` → `/report` (~5 วิ) | 82 `OK` (`a8_f8_s8_ok001..ok082.jpg`) + 55 `WARN` (`a7_f6_s6_w001..w055.jpg`) → 82 ÷ 137 = 59.85 | U1 `data-ok-rate="59.9"` · `data-alert="red"` · `data-n-ok="82"` · `data-n-warn="55"` |
| TC-G10-2 | G10 เท่ากับเกณฑ์ 60.0 → ไม่แดง | FR-08 · G10 · G9 · US-14 | Must | `RESET` → `SEED(staff1: 5 ไฟล์)` → `SETTLE(5)` → `LOGIN(reviewer1)` → `/report` (~5 วิ) | 3 `OK` + 2 `WARN` | U1 `data-ok-rate="60.0"` · `data-alert="none"` |
| TC-G10-3 | G10 สูงกว่าเกณฑ์ 0.1 (60.1) → ไม่แดง | FR-08 · G10 · G9 · US-14 | Must | `RESET` → `SEED(staff1: 138 ไฟล์ · 5 ชุด)` → `SETTLE(138)` → `LOGIN(reviewer1)` → `/report` (~5 วิ) | 83 `OK` + 55 `WARN` → 83 ÷ 138 = 60.14 | U1 `data-ok-rate="60.1"` · `data-alert="none"` |
| TC-G11-1 | G11 CSV คอลัมน์ถูกและตรงกับ `report-row` | FR-08 · G11 · US-15 | Must | `RESET` → `SEED(staff1: 7 ไฟล์)` · `SEED(staff2: 2 ไฟล์)` → `SETTLE(9)` → `LOGIN(reviewer1)` → `/report` → คลิก `report-export-csv` รับไฟล์ดาวน์โหลด (~6 วิ) | U1: 3 `OK` + 2 `WARN` + 1 `INVALID` + 1 `ERROR` · U2: 1 `OK` + 1 `ALERT` (`a3_f3_s3_a001.jpg`) | `GET /api/report/csv?date=<วันนี้>` = 200 · บรรทัดแรก `date,unit,total,ok,warn,alert,invalid,error,ok_rate` ตรงตัว · `<วันนี้>,U1,7,3,2,0,1,1,60.0` · `<วันนี้>,U2,2,1,0,1,0,0,50.0` · ทุกค่าเท่ากับ `data-*` ของ `report-row` เดียวกัน · U2 `data-alert="red"` |
| TC-G12-1 | G12 พนักงานขายเห็นเฉพาะเขตตัวเอง | FR-06 · FR-10 · G12 · US-12 | Must | `RESET` → `SEED(staff1: 2 ไฟล์)` · `SEED(staff2: 1 ไฟล์)` → `SETTLE(3)` → `LOGIN(staff2)` → `/results` (~5 วิ) | U1 `a8_f8_s8_s1a.jpg` · `a8_f8_s8_s1b.jpg` · U2 `a8_f8_s8_s2a.jpg` | `ROWS` = 1 · ทุกแถว `data-unit="U2"` · ไม่มี `data-item` ของ U1 · `override-open` = 0 |
| TC-G12-2 | G12 พนักงานขายเข้า `/report` และ `/telemetry` ไม่ได้ | FR-10 · G12 · US-12 · US-16 | Must | `RESET` → `LOGIN(staff1)` → เปิด `/report` → เปิด `/telemetry` → เปิด `/submit` (~6 วิ) | — | `/report` และ `/telemetry` → URL เป็น `/login…` หรือ HTTP 403 · ไม่มี `report-row` และ `telemetry-pending` · `/submit` เปิดได้ (`submit-files` แสดง) |
| TC-G12-3 | G12 ผู้ดูแลระบบดู `/telemetry` อย่างเดียว | FR-09 · FR-10 · G12 · US-16 | Must | `RESET` → `LOGIN(admin1)` → `/telemetry` → `/submit` → `/results` → `/report` → (ในหน้า) `POST /api/submit` 1 ไฟล์ด้วย session `admin1` (~8 วิ) | `a8_f8_s8_adm.jpg` | `/telemetry` แสดง `telemetry-pending` และ `upstream-row` · `/submit` `/results` `/report` → `/login…` หรือ 403 · `POST /api/submit` = 403 · ไม่มีรายการถูกบันทึก (`telemetry-pending` = 0) |
| TC-G12-4 | G12 ผู้ตรวจทานเห็นทุกเขต แก้ผลได้ ดูรายงานได้ | FR-06 · FR-08 · FR-10 · G12 · US-13 · US-14 | Must | `RESET` → `SEED(staff1: 1)` · `SEED(staff2: 1)` → `SETTLE(2)` → `LOGIN(reviewer1)` → `/results` → `/report` → `/telemetry` (~7 วิ) | `a8_f8_s8_s1a.jpg` (U1) · `a8_f8_s8_s2a.jpg` (U2) | `/results` `ROWS` = 2 มี `data-unit` U1 และ U2 · ทุกแถวมี `override-open` · `/report` มี `report-row` 2 แถว (U1 · U2) · `/telemetry` → `/login…` หรือ 403 |
| TC-G12-5 | G12 ผู้ไม่ได้ล็อกอินถูกกันทั้งหน้าและ API | FR-01 · FR-10 · G12 · NFR-05 | Should | `RESET` → (ไม่ล็อกอิน) เปิด `/results` `/submit` `/report` `/telemetry` → (ในหน้า) `POST /api/submit` (~6 วิ) | `a8_f8_s8_anon.jpg` | ทุกหน้า → `/login…` หรือ 403 · `POST /api/submit` = 401 |

### 2.3 ความสามารถอื่นของระบบ (FR-01 · FR-03 · FR-04 · FR-06 · FR-09 · FR-11–FR-15)

| รหัส | ชื่อ | อ้างอิง | ระดับ | ขั้นตอน | ข้อมูล | ผลที่คาด |
|---|---|---|---|---|---|---|
| TC-AUTH-1 | ล็อกอินได้ครบ 4 บัญชี | FR-01 · FR-11 · US-01 · NFR-05 | Must | `RESET` → `LOGIN` ทีละบัญชี `staff1` `staff2` `reviewer1` `admin1` (ล้าง cookie ระหว่างบัญชี) (~10 วิ) | รหัสผ่าน `Hw-test-pass` | ทุกบัญชี URL ออกจาก `/login` · `login-error` ไม่แสดง · `build-stamp` แสดงบนหน้าปลายทาง · cookie session `httpOnly=true` |
| TC-AUTH-2 | รหัสผ่านผิดเข้าไม่ได้ | FR-01 · US-01 | Must | `RESET` → เปิด `/login` → `staff1` + รหัสผิด → `login-submit` (~4 วิ) | รหัสผ่าน `wrong-pass` | `POST /api/auth/login` = 401 · `login-error` แสดง · URL ยังเป็น `/login` · ไม่มี cookie session |
| TC-SYS-1 | Health check และ `build-stamp` | FR-11 · V1 · NFR-04 | Must | `RESET` → `GET /api/health` (แสดงผลบนหน้า) → เปิด `/login` อ่าน `build-stamp` (~4 วิ) | — | `/api/health` = 200 body `{"status":"ok"}` · `build-stamp` มี `hw-3a-omhr9x` · `mock` · รหัส commit 7 ตัวฐาน 16 (ไม่ใช่ `nogit`) · เวลา UTC |
| TC-OUT-1 | Outbox: รับแล้วเป็น `QUEUED` ก่อนถูกหยิบ | FR-03 · FR-04 · FR-06 · US-02 | Must | `RESET` → `PAUSE` → `LOGIN(staff1)` → `SUBMIT(3)` → อ่านแถว → `RESUME` → รอสถานะสุดท้ายโดยไม่รีโหลด (~10 วิ) | `a8_f8_s8_q1.jpg` … `a8_f8_s8_q3.jpg` | ก่อน `RESUME`: 3 แถว `data-status="QUEUED"` · `data-seq=""` · `data-attempts="0"` · `data-urgent="false"` · `data-unit="U1"` · หลัง `RESUME` ≤ 4 วินาที: `data-status="OK"` · `data-seq` 1–3 · `data-attempts="1"` |
| TC-DSP-1 | Dispatcher บันทึก `X-Request-Id`/`X-Upstream` ตามที่ NGINX ส่ง | FR-04 · FR-09 · FR-06 · NFR-06 | Must | `RESET` → `LOGIN(staff1)` → `SUBMIT(4)` → `FINAL` ทั้ง 4 → `LOGIN(admin1)` `/telemetry` (~10 วิ) | `a8_f8_s8_d1.jpg` … `a8_f8_s8_d4.jpg` | ทุกแถว `data-request-id` ตรง `^[0-9a-f]{32}$` และไม่ซ้ำกัน · `data-upstream` ไม่ว่างและเป็นค่าหนึ่งใน `upstream-row[data-upstream]` · ผลรวม `data-count` ของ `upstream-row` = 4 |
| TC-RES-1 | หน้าผล: รายการใหม่อยู่บน และมี `data-*` ครบ 9 ตัว | FR-06 · US-12 · NFR-08 | Must | `RESET` → `LOGIN(staff1)` → `SUBMIT([a8_f6_s6.jpg])` → `FINAL` → `SUBMIT([a7_f6_s6.jpg])` → `FINAL` (~9 วิ) | `a8_f6_s6.jpg` แล้ว `a7_f6_s6.jpg` | `result-row` แถวแรก `data-item="a7_f6_s6.jpg"` แถวที่ 2 `a8_f6_s6.jpg` · ทุกแถวมีแอตทริบิวต์ `data-item` `data-unit` `data-urgent` `data-status` `data-original-status` `data-seq` `data-attempts` `data-upstream` `data-request-id` |
| TC-RES-2 | หน้าผลไม่แบ่งหน้า ≥ 300 แถว | FR-06 · NFR-08 | Should | `RESET` → `SEED(staff1: 300 ไฟล์ · 10 ชุด)` → `SETTLE(300)` → `LOGIN(reviewer1)` → `/results` (~6 วิ) | `a8_f8_s8_m001..m300.jpg` | `ROWS` = 300 ในหน้าเดียว · แถวแรก `data-item="a8_f8_s8_m300.jpg"` (หรือไฟล์ของชุดสุดท้าย) |
| TC-TEL-1 | `telemetry-pending` นับเฉพาะรายการปกติที่ค้าง | FR-09 · G6 · US-16 | Must | `RESET` → `PAUSE` → `SEED(staff1: ปกติ 7)` · `SEED(staff1: ด่วน 3)` → `LOGIN(admin1)` → `/telemetry` → `RESUME` → รอ (~8 วิ) | ปกติ `a8_f8_s8_t1..t7.jpg` · ด่วน `a8_f8_s8_tu1..tu3.jpg` | ก่อน `RESUME`: `telemetry-pending` = 7 · `upstream-row` 2 แถว แต่ละแถวมี `data-upstream` `data-state` (`up`/`down`) `data-count` · หลัง `RESUME` ≤ 4 วินาที: `telemetry-pending` = 0 และผลรวม `data-count` = 10 |
| TC-LB-1 | กระจายงานไป 2 upstream (`least_conn`) | FR-15 · FR-09 · FR-12 · V15 · US-19 | Must | `RESET` → `LOGIN(staff1)` → `SUBMIT(30)` → รอสถานะสุดท้าย → `LOGIN(admin1)` `/telemetry` (~13 วิ) · ตรวจเสริมนอกเบราว์เซอร์: `hw/app/logs/nginx_access.log` | `a8_f8_s8_lb01..lb30.jpg` | `upstream-row` = 2 แถว · `data-count` > 0 ทั้งคู่ · ผลรวม `data-count` = 30 · `data-state="up"` ทั้งคู่ · (เสริม) ล็อกมีที่อยู่ upstream 2 ค่าและช่องสุดท้าย `hw-3a-omhr9x` |
| TC-FO-1 | Failover: หยุด `mock-ai-1` แล้วงานยังสำเร็จครบ | FR-15 · FR-04 · V16 · NFR-03 · US-19 | Must | `RESET` → `docker compose stop mock-ai-1` → รอ 10 วินาที (ก่อนบันทึก) → `LOGIN(staff1)` → `SUBMIT(20)` → รอสถานะสุดท้าย → `LOGIN(admin1)` `/telemetry` (~13 วิ) → หลังจบ `docker compose start mock-ai-1` และรอ `GET /api/health` = 200 | `a8_f8_s8_fo01..fo20.jpg` | 20 แถว `data-status="OK"` · ไม่มี `ERROR` · `upstream-row` ของ `mock-ai-0` `data-state="up"` · ของ `mock-ai-1` `data-state="down"` |
| TC-SEC-1 | NGINX ปฏิเสธคำขอที่ไม่มีหรือผิด Bearer key | FR-04 · FR-15 · NFR-05 · US-19 | Should | `RESET` → จาก container `web` เรียก `POST http://nginx:8080/v1/detect` 2 ครั้ง (ไม่มี `Authorization` · key ผิด `Bearer wrong-key`) แสดงผลบนหน้า → `LOGIN(staff1)` `SUBMIT([a8_f8_s8_k.jpg])` → `FINAL` (~8 วิ) | `a8_f8_s8_k.jpg` | 2 คำขอแรก = 401 · คำขอของ Dispatcher (มี key จาก `.env`) สำเร็จ: แถว `data-status="OK"` `data-attempts="1"` |
| TC-API-1 | Test API ต้องมี `X-Test-Key` และ reset ล้างข้อมูลจริง | FR-12 · NFR-05 | Must | `RESET` → `SEED(staff1: 2)` → `SETTLE(2)` → (แสดงบนหน้า) `POST /api/test/reset` ไม่มี header · header ผิด · `POST /api/test/dispatcher` header ผิด → `RESET` (header ถูก) → `LOGIN(reviewer1)` `/results` (~7 วิ) | header ผิด `X-Test-Key: wrong` | ไม่มี/ผิด header = 403 ทั้ง 3 คำขอ · header ถูก = 200 `{"ok":true}` · `ROWS` = 0 หลัง reset |
| TC-BUG-1 | ไม่มีคำใบ้ `BUG_MODE` บนหน้าเว็บและ API (และใช้ชุดนี้ในระยะ D5) | FR-13 · V17 | Should | `RESET` → `GET /api/health` (แสดงบนหน้า) → `LOGIN(reviewer1)` → `/results` `/report` อ่าน `build-stamp` (~6 วิ) · ระยะ D5 รัน Test Case ทั้งแผนซ้ำกับ `BUG_MODE=1` | — | `build-stamp` ไม่มีคำว่า `bug` (ไม่สนตัวพิมพ์) · body ของ `/api/health` = `{"status":"ok"}` ตรงตัว · (D5) ผลอยู่ใน `test/BUG-HUNT.md` |
| TC-ART-1 | ผลการเทรนครบตามกติกา (ข้อยกเว้น: ตรวจไฟล์ใน repository ไม่ใช่หน้าเว็บ · ทำซ้ำได้ทุกครั้ง) | FR-14 · US-17 · NFR-07 | Should | **เงื่อนไขก่อนเริ่ม:** รันหลังจบระยะ M เท่านั้น · ไฟล์ `hw/results/train/train-config.json` · `model-card.json` · `split.json` ถูก commit แล้วและ sha256 ถูกล็อกใน `evidence/live/heartbeat.jsonl` (ตรวจ sha256 ตรงก่อนอ่านค่า) · ไม่ต้อง `RESET` · ไม่ใช้เว็บโหมดจำลอง · **ขั้น:** อ่านไฟล์ทั้ง 3 ด้วย `file://` หรือสคริปต์อ่าน JSON (~6 วิ) | `hw/results/train/train-config.json` · `model-card.json` · `split.json` (ไฟล์ที่ commit แล้ว ผลเดิมทุกครั้ง) | `seed` = 4201905768 (= `SEED` · NFR-07) · จำนวน epoch ≥ 10 · เวลา `train` ≤ 60 นาที · `conf_threshold` เป็นค่าเดียวและ `selected_checkpoint` เลือกจาก Validation · `split.json` ใช้ Training **1,547** ภาพ และ Validation **486** ภาพ ไม่มีรายการของ Test Set (216 ภาพ) หรือชุดวัดผลลับ (FR-14 · TEST-DATA แถว Dataset) · ถ้าไม่มีไฟล์หรือ sha256 ไม่ตรง = ไม่ผ่าน (จัดเป็น "เว็บผิด" ฝั่งงาน M) |

---

## 3. ตาราง Traceability

### 3.1 Functional Requirement → Test Case

| FR | ชื่อ | Test Case |
|---|---|---|
| FR-01 | การยืนยันตัวตน | TC-AUTH-1 · TC-AUTH-2 · TC-G12-5 |
| FR-02 | ส่งภาพเป็นชุดและชุดด่วน | TC-G1-1 ถึง TC-G1-4 · TC-G2-1 ถึง TC-G2-4 · TC-G3-1 ถึง TC-G3-4 · TC-G6-1 ถึง TC-G6-5 · TC-G5-3 |
| FR-03 | Outbox ใน PostgreSQL | TC-OUT-1 · TC-G1-3 · TC-G3-2 · TC-G6-1 · TC-G6-2 |
| FR-04 | Dispatcher | TC-G4-1 · TC-G4-2 · TC-G5-1 · TC-G5-2 · TC-G5-4 · TC-G5-5 · TC-G5-6 · TC-DSP-1 · TC-OUT-1 · TC-FO-1 · TC-SEC-1 |
| FR-05 | กติกาสถานะ (Rule Engine) | TC-R1-1 ถึง TC-R1-6 · TC-R2-1 · TC-R3-1 ถึง TC-R3-4 · TC-R4-1 ถึง TC-R4-6 · TC-PRI-1 ถึง TC-PRI-3 · TC-MOCK-1 · TC-MOCK-2 |
| FR-06 | หน้าผล `/results` | TC-RES-1 · TC-RES-2 · TC-OUT-1 · TC-G12-1 · TC-G12-4 · TC-R1-1 |
| FR-07 | แก้ผลพร้อมประวัติ | TC-G8-1 ถึง TC-G8-6 · TC-G9-3 |
| FR-08 | รายงานรายวันและ CSV | TC-G9-1 ถึง TC-G9-4 · TC-G10-1 ถึง TC-G10-3 · TC-G11-1 · TC-G12-4 |
| FR-09 | หน้าสถานะระบบ `/telemetry` | TC-TEL-1 · TC-LB-1 · TC-DSP-1 · TC-G6-3 · TC-G6-4 · TC-G12-3 |
| FR-10 | ควบคุมสิทธิ์ | TC-G12-1 ถึง TC-G12-5 · TC-G8-5 |
| FR-11 | `build-stamp` และ Health Check | TC-SYS-1 · TC-AUTH-1 |
| FR-12 | โหมดจำลองและ Test API | TC-MOCK-1 · TC-MOCK-2 · TC-G5-1 · TC-G5-2 · TC-G5-4 ถึง TC-G5-6 · TC-API-1 · TC-LB-1 |
| FR-13 | `BUG_MODE=1` | TC-BUG-1 (และทั้งแผนในระยะ D5) |
| FR-14 | เตรียมข้อมูลและเทรน | TC-ART-1 (ตรวจไฟล์ใน `hw/results/train/` หลังจบระยะ M) |
| FR-15 | Serving 2 GPU (ส่วน NGINX `least_conn` · Failover · Bearer key ที่โหมดจำลองมีเหมือนกัน) | TC-LB-1 · TC-FO-1 · TC-SEC-1 |

### 3.2 Business Rule → Test Case

| BR | ค่าขอบที่ทดสอบ | Test Case |
|---|---|---|
| G1 | 0 ปฏิเสธ · 1 รับ · 30 รับ · 31 ปฏิเสธ | TC-G1-1 · TC-G1-2 · TC-G1-3 · TC-G1-4 · TC-G3-4 |
| G2 | 5,242,879 รับ · 5,242,880 รับ · 5,242,881 ปฏิเสธ · ไม่ใช่ภาพ ปฏิเสธ · PNG รับ | TC-G2-1 · TC-G2-2 · TC-G2-3 · TC-G2-4 |
| G3 | ด่วน 4 รับ · 5 รับ · 6 ปฏิเสธ · ปกติ 6 รับ | TC-G3-1 · TC-G3-2 · TC-G3-3 · TC-G3-4 · TC-G6-4 |
| G4 | ด่วนติดกัน 3 → ด่วนได้ · 4 → ปกติ · ไม่มีปกติรอ → ด่วนติดกัน 6 | TC-G4-1 · TC-G4-2 |
| G5 | เส้นจำนวนครั้ง: ล้มเหลว 2 + สำเร็จ (attempts 3) · ล้มเหลว 3 → `ERROR` attempts 3 ไม่มีครั้งที่ 4 · ส่งใหม่ได้ · เส้นเวลา: 59 วินาที สำเร็จ · 60 วินาที สำเร็จ · 61 วินาที ไม่สำเร็จ | TC-G5-1 · TC-G5-2 · TC-G5-3 · TC-G5-4 · TC-G5-5 · TC-G5-6 (+ unit test 60,000/60,001 ms เป็นส่วนเสริม) |
| G6 | P + n = 199 รับ · 200 รับ · 201 → 429 + `Retry-After: 60` · 208/209/216/217 → 60/120/120/180 · ด่วนไม่ติดเพดาน | TC-G6-1 · TC-G6-2 · TC-G6-3 · TC-G6-5 · TC-G6-4 · TC-TEL-1 |
| G7 | R2+R4 → `INVALID` · R3+R4 → `INVALID` · R1+R3 → `ALERT` | TC-PRI-1 · TC-PRI-2 · TC-PRI-3 · TC-R4-1 |
| G8 | 9 ปฏิเสธ · 10 รับ · 11 รับ · ตัดช่องว่าง · สิทธิ์ · สถานะเดิมคงอยู่ | TC-G8-1 · TC-G8-2 · TC-G8-3 · TC-G8-4 · TC-G8-5 · TC-G8-6 · TC-G9-3 |
| G9 | `NA` · ปัดครึ่งขึ้น 6.25 → 6.3 · หลังแก้ผล · ไม่นับ `INVALID`/`ERROR` · วันตาม Asia/Bangkok | TC-G9-1 · TC-G9-2 · TC-G9-3 · TC-G9-4 · TC-G11-1 |
| G10 | 59.9 แดง · 60.0 ไม่แดง · 60.1 ไม่แดง · `NA` ไม่แดง | TC-G10-1 · TC-G10-2 · TC-G10-3 · TC-G9-1 · TC-G9-2 |
| G11 | หัวคอลัมน์ 9 ตัวตามลำดับ · ค่าตรง `report-row` | TC-G11-1 |
| G12 | `staff2` ไม่เห็น U1 · `staff1` เข้า `/report` `/telemetry` ไม่ได้ · `admin1` ส่ง/แก้ผลไม่ได้ · `reviewer1` เห็นทุกเขต · ผู้ไม่ล็อกอิน | TC-G12-1 · TC-G12-2 · TC-G12-3 · TC-G12-4 · TC-G12-5 · TC-G8-5 |
| R1 | T 9 · 10 · 11 · 19 · 20 · 21 | TC-R1-1 ถึง TC-R1-6 · TC-PRI-3 |
| R2 | N 0 · 1 · 2 | TC-R2-1 · TC-R3-1 · TC-R3-2 · TC-R4-2 · TC-R4-3 |
| R3 | N 1 · 2 · 3 · 4 | TC-R3-1 ถึง TC-R3-4 · TC-PRI-2 |
| R4 | T 0 · 1 · 2 · 44 · 45 · 46 | TC-R4-1 ถึง TC-R4-6 · TC-PRI-1 · TC-PRI-2 |

### 3.3 User Story → Test Case

| User Story | ระดับ | Test Case |
|---|---|---|
| US-01 เข้าสู่ระบบตามบทบาทและเขต | Must | TC-AUTH-1 · TC-AUTH-2 |
| US-02 ส่งภาพเป็นชุด 1–30 รูป | Must | TC-G1-1 ถึง TC-G1-4 · TC-OUT-1 |
| US-03 ตรวจชนิดและขนาดไฟล์ | Must | TC-G2-1 ถึง TC-G2-4 |
| US-04 ชุดด่วนไม่เกิน 5 รูป | Must | TC-G3-1 ถึง TC-G3-4 · TC-G6-4 |
| US-05 ด่วนแซงคิวแบบ 4 : 1 | Must | TC-G4-1 · TC-G4-2 |
| US-06 เพดานคิว 200 และ 429 | Must | TC-G6-1 ถึง TC-G6-5 |
| US-07 ลองซ้ำไม่เกิน 3 ครั้ง | Must | TC-G5-1 ถึง TC-G5-6 |
| US-08 นับขวดและสถานะจากขวดรวม | Must | TC-R1-1 ถึง TC-R1-6 · TC-MOCK-1 |
| US-09 ยี่ห้อหมด | Must | TC-R2-1 |
| US-10 ยี่ห้อใกล้หมด | Must | TC-R3-1 ถึง TC-R3-4 |
| US-11 ภาพใช้ไม่ได้และลำดับสถานะ | Must | TC-R4-1 ถึง TC-R4-6 · TC-PRI-1 ถึง TC-PRI-3 |
| US-12 ดูผลของเขตตัวเอง | Must | TC-G12-1 · TC-G12-2 · TC-RES-1 |
| US-13 แก้สถานะพร้อมเหตุผล | Must | TC-G8-1 ถึง TC-G8-6 · TC-G9-3 · TC-G12-4 |
| US-14 รายงานรายวันและสีแดง | Must | TC-G9-1 ถึง TC-G9-4 · TC-G10-1 ถึง TC-G10-3 · TC-G12-4 |
| US-15 CSV | Must | TC-G11-1 |
| US-16 `/telemetry` สำหรับไอที | Must | TC-TEL-1 · TC-G12-2 · TC-G12-3 |
| US-17 ความแม่นของโมเดลและเทียบ baseline | Must | TC-ART-1 (ส่วน seed · epoch · split · `conf_threshold` จากไฟล์ใน repository · ค่า `status_agreement` ตรวจในระยะ C · NFR-02) |
| US-18 ตอบเร็วแทบทันที | Should | TC-G1-3 (p95 ตรวจในระยะ C · NFR-01) |
| US-19 API key และ Failover 2 GPU | Should | TC-LB-1 · TC-FO-1 · TC-SEC-1 |
| US-20 กรองรายการ `ALERT` | Could | — (นอกขอบเขตรุ่นนี้ · หัวข้อ 1.1) |

---

## 4. เกณฑ์เริ่มและเกณฑ์ออก

### 4.1 Entry Criteria

1. `GET /api/health` = 200 `{"status":"ok"}` ภายใน 600 วินาทีหลัง `docker compose up -d --build` ด้วย `.env.example` ที่ไม่แก้
2. `.env` เป็น `AI_MODE=mock` · `BUG_MODE=0` · `ENABLE_TEST_API=1` และ `POST /api/test/reset` ตอบ 200
3. ไฟล์ทดสอบสร้างครบด้วย `make_fixtures.py` (ขนาดไฟล์ G2 ตรงไบต์)

### 4.2 Exit Criteria (เงื่อนไขตัวเลข · ต้องผ่านทุกข้อ)

| # | เงื่อนไข | ค่าที่ต้องได้ |
|---|---|---|
| E1 | Test Case ระดับ **Must** ที่ผ่าน (เว็บ `BUG_MODE=0`) | **100%** (66 จาก 66) |
| E2 | Test Case ระดับ **Should** ที่ผ่าน | **≥ 90%** (≥ 13 จาก 14) และข้อที่ไม่ผ่านทุกข้อจัดสาเหตุ เว็บผิด / แผนผิด / สคริปต์ผิด |
| E3 | ข้อบกพร่องรุนแรงสูง (Critical/High: ผิดกติกา R1–R4 · G1–G12 หรือระบบล่ม) ที่ยังเปิด | **0** ข้อ · รุนแรงกลางที่เปิดได้ไม่เกิน **2** ข้อ และต้องมีวิธีเลี่ยง |
| E4 | เวลาประมวลผลชุด 30 รายการจนได้สถานะสุดท้ายครบ (TC-G1-3) | **≤ 15 วินาที** ในการรันจริง (เพดานระบบ NFR-04 ≤ 60 วินาที) |
| E5 | ความแน่นอนของผล: รันทั้งแผน 2 รอบติดกัน | ผลรายข้อตรงกัน **100%** (flaky = 0 ข้อ) |
| E6 | หลักฐาน: Test Case ที่มีผลใน `TEST-REPORT.md` และมี GIF | **100%** · GIF ทุกไฟล์ยาว **≤ 20 วินาที** |
| E7 | Traceability: FR (15 ข้อ) และ BR (16 ข้อ) ที่มี Test Case ≥ 1 ข้อ | **100%** (31 จาก 31) |

ระดับความรุนแรง: **Critical** ระบบเปิดไม่ได้ ล็อกอินไม่ได้ หรือข้อมูลรั่วข้ามเขต · **High** สถานะ/การปฏิเสธชุด/รายงานผิดกติกา · **Medium** การแสดงผลหรือข้อความผิดแต่กติกาถูก · **Low** ความสวยงาม (เช่น `favicon.ico` 404)

---

## 5. ตารางนับ Test Case (นับจากแถว `| TC-` ในหัวข้อ 2)

| หมวด | ทั้งหมด | Must | Should |
|---|---|---|---|
| 2.1 Test Case ขั้นต่ำ (20) + เสริม R/G7/mock | 22 | 21 | 1 |
| 2.2 กติกากลาง G1–G12 | 44 | 35 | 9 |
| 2.3 ความสามารถอื่นของระบบ | 14 | 10 | 4 |
| **รวม** | **80** | **66** | **14** |

Test Case ขั้นต่ำของโจทย์หัวข้อ 9 ครบ 20 ข้อด้วยรหัสเดิม: TC-R1-1 ถึง TC-R1-6 · TC-R2-1 · TC-R3-1 ถึง TC-R3-4 · TC-R4-1 ถึง TC-R4-6 · TC-PRI-1 · TC-PRI-2 · TC-MOCK-1

---

## 6. ประวัติการแก้

| รอบ | ข้อที่ผู้ตรวจแจ้ง | ระดับ | แก้อย่างไร |
|---|---|---|---|
| 0 | — (ฉบับแรก ยังไม่ได้ตรวจไขว้ D3) | — | — |
| 1 | G5 เส้นเวลา 60 วินาทีอ้างว่าตรวจด้วย unit test แต่ไม่มีแถว `\| TC-` ของ 59 / 60 / 61 วินาที ค่าขอบ G5 จึงไม่ครบ | สูง | เพิ่ม TC-G5-4 (59 วินาที → `OK` attempts 1) · TC-G5-5 (60 วินาที → `OK` attempts 1) · TC-G5-6 (61 วินาที → `ERROR` attempts 3) ระดับ Must · เพิ่มสัญลักษณ์ `DELAY(ms)` ที่ตั้ง `MOCK_DELAY_MS` ระหว่างเตรียมข้อมูล (การรอ 60–190 วินาทีอยู่นอก GIF · ส่วนที่บันทึก ≤ 8 วินาที) · เพิ่มไฟล์ `a8_f8_s8_t59/t60/t61.jpg` ในหัวข้อ 1.3 · แก้หัวข้อ 1.1 ให้ unit test เหลือเป็นส่วนเสริมสำหรับจุด 60,000 ms ตรงตัว · ปรับ Traceability FR-04 · FR-12 · G5 · US-07 |
| 1 | TC-G6-5 ทดสอบสูตร `Retry-After` ที่ P + n = 208 · 209 · 217 แต่ขาด 216 (ต้องได้ 120) | สูง | เพิ่ม `SUBMIT(16)` → 429 `Retry-After: 120` ใน TC-G6-5 (ครบ 208/209/216/217 → 60/120/120/180) · ยกระดับเป็น Must เพราะเป็นเส้นค่าขอบของ G6 ในโจทย์ · ปรับแถว G6 ใน Traceability |
| 1 | (ผลจากการแก้ 2 ข้อบน) | — | ตารางนับหัวข้อ 5 เป็น 80 ข้อ (Must 66 · Should 14) · Exit Criteria E1 = 66 จาก 66 · E2 ≥ 13 จาก 14 |
| 3 | G5 เส้นเวลา: TC-G5-5 ใช้ `MOCK_DELAY_MS=59800` แต่อ้างว่าแทนเส้น 60 วินาที | สูง | แก้เป็น `DELAY(60000)` ตรงตัว (หัวข้อ 1.3 · 1.1 ตามกัน) · ผลที่คาดตาม REQUIREMENTS แถว G5: ตอบครบที่ 60 → `OK` · `data-attempts=1` · ลบเหตุผลเรื่อง 59.8 วินาที · ระบุว่าถ้าเว็บหมดเวลาที่ 60 วินาทีพอดี = เว็บผิด D4 ต้องรายงาน |
| 3 | TC-ART-1 ทำซ้ำในโหมดจำลองไม่ได้ | สูง | ระบุเงื่อนไขก่อนเริ่ม: รันหลังจบระยะ M กับไฟล์ที่ commit แล้วใน `hw/results/train/` (sha256 ล็อกใน `evidence/live/heartbeat.jsonl`) · ผลที่คาดเป็นตัวเลขตาม FR-14 และ NFR-07 (seed 4201905768 · epoch ≥ 10 · ≤ 60 นาที · 1,547 / 486 ภาพ · ไม่มี Test Set) · เพิ่มแถว "ข้อยกเว้น TC-ART-1" ในหัวข้อ 1.2 ว่าเป็น Test Case เดียวที่ตรวจไฟล์ใน repository และรันเมื่อใด · ปรับหัวข้อ 1.1 |
| 3 | Traceability FR-14 / US-17 ไม่สอดคล้องกับ TC-ART-1 | กลาง | ปรับแถว FR-14 และ US-17 ให้ตรงกับวิธีตรวจไฟล์ใน repository หลังจบระยะ M |
| 3 | (ผลจากการแก้ 3 ข้อบน) | — | จำนวน Test Case ไม่เปลี่ยน: 80 ข้อ (Must 66 · Should 14) · ตารางนับหัวข้อ 5 และ Exit Criteria คงเดิม |
