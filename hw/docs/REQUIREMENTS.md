# Software Requirements Specification · CoolerCheck (ข้อ 10 · แทร็ก A)

**ระบบ:** CoolerCheck — นับขวด `cola` · `fanta` · `sprite` จากภาพกล้องในตู้แช่ แล้วบอกว่าตู้ไหนต้องเติม  
**แทร็ก:** A (YOLO11s Fine-tune · FastAPI Micro-batching · NGINX `least_conn`)  
**เลขผู้สอบ:** `<เลขผู้สอบ>` · **Nonce:** `<NONCE>` · **SEED:** `<SEED>` · **ป้ายเครื่อง (`tag`):** `<STUDENT_TAG>`  
**อ้างอิง:** [USER-STORIES.md](USER-STORIES.md) · ไฟล์โจทย์ `problems/10_coolercheck.md` · โจทย์กลาง `README.md`

---

## 1. Functional Requirements (FR)

| รหัส | ชื่อข้อกำหนด | รายละเอียด |
|---|---|---|
| **FR-01** | การยืนยันตัวตน | หน้า `/login` และ API `/api/auth/login` · `/api/auth/logout` · `/api/auth/me` ตรวจชื่อผู้ใช้และรหัสผ่าน (เก็บแบบ hash) สร้าง session cookie `HttpOnly` และแสดงข้อความใน `login-error` เมื่อข้อมูลไม่ถูกต้อง |
| **FR-02** | ส่งภาพเป็นชุดและชุดด่วน | พนักงานขาย (`staff1`/`U1`, `staff2`/`U2`) ส่งภาพที่ `/submit` (`POST /api/submit` multipart: `files[]`, `urgent`) ตรวจ G1 · G2 · G3 · G6 ทั้งชุดก่อนบันทึก ผิดข้อใดปฏิเสธทั้งชุด ไม่บันทึกแถวใด และแสดงข้อความใน `submit-error` |
| **FR-03** | Outbox ใน PostgreSQL | ชุดที่ผ่านการตรวจบันทึก 1 แถวต่อ 1 ภาพในตาราง `items` สถานะ `QUEUED` · `attempts = 0` · `seq = NULL` · `urgent` · `unit_code` ของผู้ส่ง · `submit_date` = วันที่ส่งตาม Asia/Bangkok ภายใน transaction เดียว |
| **FR-04** | Dispatcher | หยิบงานด้วย `FOR UPDATE SKIP LOCKED` ตาม G4 กำหนด `seq` เฉพาะการหยิบครั้งแรก ส่ง `POST /v1/detect` ไป NGINX พร้อม `Authorization: Bearer <AI_API_KEY>` บันทึก `X-Request-Id` และ `X-Upstream` ตามที่ได้รับ ลองซ้ำตาม G5 และหยุด/เปิดได้ด้วย `dispatcher_state.paused` |
| **FR-05** | กติกาสถานะ (Rule Engine) | นับกรอบจาก `raw.boxes` ที่ `conf ≥ raw.conf_threshold` แยกคลาส (`coca-cola` → `cola`, `fanta`, `sprite`) แล้วคิดสถานะตาม R1–R4 และ G7 ด้วยฟังก์ชันเดียว `evaluateStatus({cola, fanta, sprite})` ใน `web/lib/rules.ts` ใช้ทั้งโหมดจำลองและโหมด GPU |
| **FR-06** | หน้าผล `/results` | แสดงทุกรายการที่ผู้ใช้มีสิทธิ์เห็นในหน้าเดียว ไม่แบ่งหน้า (≥ 300 แถว) ใหม่อยู่บน แต่ละแถวแสดงชื่อไฟล์ · เขต · จำนวน `cola`/`fanta`/`sprite` · `T` · สถานะ และมี `result-row` พร้อม `data-item` · `data-unit` · `data-urgent` · `data-status` · `data-original-status` · `data-seq` · `data-attempts` · `data-upstream` · `data-request-id` · รีเฟรชเองทุก ≤ 2 วินาที |
| **FR-07** | แก้ผลพร้อมประวัติ | เฉพาะ `reviewer1` เห็น `override-open` และแก้สถานะของรายการที่มีสถานะสุดท้าย (`OK`/`WARN`/`ALERT`/`INVALID`) เป็นค่าใหม่ 1 ใน 4 ค่านี้ เหตุผล ≥ 10 ตัวอักษร (G8) คง `original_status` บันทึกผู้แก้ สถานะก่อน/หลัง เหตุผล เวลา ลงตาราง `overrides` แบบเพิ่มอย่างเดียว |
| **FR-08** | รายงานรายวันและ CSV | `/report` มี `report-date` (ค่าเริ่มต้นวันนี้ Asia/Bangkok) แสดง `report-row` ของ `U1` และ `U2` ตาม G9–G10 และปุ่ม `report-export-csv` (`GET /api/report/csv?date=`) ตาม G11 |
| **FR-09** | หน้าสถานะระบบ `/telemetry` | เฉพาะ `admin1` · แสดง `telemetry-pending` และ `upstream-row` 1 แถวต่อ upstream พร้อม `data-upstream` · `data-state` · `data-count` อัปเดตทุก ≤ 2 วินาที |
| **FR-10** | ควบคุมสิทธิ์ (G12) | ตรวจสิทธิ์ทั้งหน้าเว็บ (redirect `/login` หรือ `403`) และทุก API route (`401`/`403`) ตามเมทริกซ์ G12 · ข้อมูลของพนักงานขายถูกกรองด้วย `unit_code` ที่ฝั่ง server |
| **FR-11** | `build-stamp` และ Health Check | ท้ายทุกหน้ามี `build-stamp`: `STUDENT_TAG` · `AI_MODE` · รหัส commit แบบสั้น · เวลา UTC ของเซิร์ฟเวอร์ · (โหมด GPU) instance id ของ Vast.ai · `GET /api/health` ตอบ `200 {"status":"ok"}` เมื่อเว็บและฐานข้อมูลพร้อม |
| **FR-12** | โหมดจำลองและ Test API | `AI_MODE=mock` ใช้ container `nginx` + `mock-ai-0` + `mock-ai-1` ที่ตอบจากชื่อไฟล์ `a<cola>_f<fanta>_s<sprite>` (ชื่อแบบอื่น = `a8_f8_s8`) รองรับ `poison` และ `fail2` · `POST /api/test/reset` และ `POST /api/test/dispatcher` เปิดเมื่อ `ENABLE_TEST_API=1` และมี `X-Test-Key: hw-test-key` |
| **FR-13** | `BUG_MODE=1` | เมื่อ `BUG_MODE=1` กติกา 3 ข้อจาก R1–R4 และ G3–G6 ผิดที่ค่าขอบตาม `BUGS-SECRET.md` โดยไม่มีคำใบ้บนหน้าเว็บหรือใน API |
| **FR-14** | เตรียมข้อมูลและเทรน (`ai/train/`) | ดาวน์โหลด `soda-bottles` รุ่น 4 (Roboflow, YOLO format) ด้วย `ROBOFLOW_API_KEY` · ใช้ Training Set 1,547 ภาพ และ Validation Set 486 ภาพ ทั้งหมด **ไม่แตะ Test Set (216 ภาพ)** · แมปคลาสด้วยชื่อ (`coca-cola`→`cola`, `fanta`, `sprite`) · เขียน `split.json` · `DATA-CARD.md` · คัดลอก `data.yaml` · เทรน `yolo11s.pt` ≥ 10 epoch ภายใน 60 นาที seed = `SEED` · บันทึก `baseline.pt` เมื่อจบ epoch ที่ 3 และ `best.pt` · เขียน `train-log.csv` (ทุก step) · `val-log.csv` (ทุก epoch) · `train-config.json` · `model-card.json` · `curves.png` · เลือก `conf_threshold` 1 ค่าจาก Validation |
| **FR-15** | Serving 2 GPU และชุดวัดผล (`ai/serve/` · `ai/eval/` · `ai/loadgen/` · `app/dashboard/`) | FastAPI + micro-batching พอร์ต `8101–8104` (GPU 0) และ `8201–8204` (GPU 1) หลัง NGINX 1.27 พอร์ต `8080` (`least_conn` + Failover + `log_format hw`) · `nginx_c1.conf` · `nginx_c2.conf` · `nginx.conf` · สคริปต์วัด validation และชุดวัดผลลับ (`val_predictions.jsonl`, `baseline_predictions.jsonl`, `predictions.jsonl`) · `loadgen` (c1/c2/c3 → `loadgen_raw.jsonl`, `summary.json`) · ทดสอบ Failover (`failover_timeline.json`) · Live Training Dashboard 1280×720 + สคริปต์จับภาพทุก 20 วินาที |

---

## 2. Business Rules (BR) — G1–G12 และ R1–R4 (ครบ 16 ข้อ)

หมายเหตุการคำนวณ:
- `T = cola + fanta + sprite` · `N = min(cola, fanta, sprite)`
- ค่าขอบที่เป็นทศนิยมหรือร้อยละเทียบด้วยจำนวนเต็ม (เช่น 60.0 → 600 หน่วยของ 0.1%)
- ความยาวข้อความนับเป็น Unicode code point หลังตัดช่องว่างหัวท้าย

### 2.1 กติกากลาง (G1–G12)

| รหัส | เรื่อง | นิยามกติกา | ค่าขอบ 3 จุด (ต่ำกว่าเส้น · เท่ากับเส้น · สูงกว่าเส้น) |
|---|---|---|---|
| **G1** | ขนาดชุด | ชุดละ 1–30 รายการ เกินหรือว่างปฏิเสธทั้งชุด | • เส้นบน 30: 29 → รับ · 30 → รับ · 31 → ปฏิเสธทั้งชุด<br>• เส้นล่าง 1: 0 → ปฏิเสธ · 1 → รับ · 2 → รับ |
| **G2** | ชนิดและขนาดรายการ | ภาพ JPG หรือ PNG (ตรวจ magic bytes) ไม่เกิน 5 MB = 5,242,880 ไบต์ มีรายการใดผิด ปฏิเสธทั้งชุด | • เส้นขนาด 5,242,880 ไบต์: 5,242,879 → รับ · 5,242,880 → รับ · 5,242,881 → ปฏิเสธทั้งชุด<br>• ชนิด: JPG → รับ · PNG → รับ · ไฟล์อื่น (เช่นข้อความที่ตั้งชื่อ `.jpg`) → ปฏิเสธทั้งชุด |
| **G3** | งานด่วน | ติ๊ก "ด่วน" ได้ทั้งชุด ชุดด่วนมีได้ไม่เกิน 5 รายการ | • เส้น 5: 4 → รับ · 5 → รับ · 6 → ปฏิเสธทั้งชุด |
| **G4** | ลำดับ 4 : 1 | หยิบด่วนก่อนปกติ เมื่อมีปกติรอ หยิบด่วนติดกันได้ไม่เกิน 4 รายการ รายการถัดไปต้องเป็นปกติ ในกลุ่มเดียวกันเรียงตามเวลาที่รับ วัดจาก `data-seq` | • เส้นด่วนติดกัน 4 (มีปกติรอ): ด่วนติดกัน 3 → ถัดไปเป็นด่วนได้ · ด่วนติดกัน 4 → ถัดไปต้องเป็นปกติ · ไม่มีปกติรอ → ด่วนติดกันกี่รายการก็ได้ |
| **G5** | ลองซ้ำ 3 ครั้ง | ไม่สำเร็จ = HTTP ไม่ใช่ 200 · เกิน 60 วินาที · เชื่อมต่อไม่ได้ · คำตอบแปลง JSON ไม่ได้ · ส่งรวมไม่เกิน 3 ครั้ง ครบ 3 ครั้ง → `ERROR` ไม่มีครั้งที่ 4 · ส่งรายการนั้นใหม่ได้ | • เส้นจำนวนครั้ง 3: ล้มเหลว 2 ครั้งแล้วครั้งที่ 3 สำเร็จ → ได้ผลปกติ (`data-attempts=3`) · ล้มเหลว 3 ครั้ง → `ERROR` (`data-attempts=3`) · `data-attempts` ไม่เกิน 3<br>• เส้นเวลา 60 วินาที: ตอบครบที่ 59 → สำเร็จ · 60 → สำเร็จ · 61 → ไม่สำเร็จ |
| **G6** | เพดาน 429 | `P` = รายการ **ปกติ** ที่ `QUEUED` + `PROCESSING` ทั้งระบบ · ชุดปกติขนาด `n` รับเมื่อ `P + n ≤ 200` · เกินปฏิเสธทั้งชุดด้วย HTTP `429` + `Retry-After = max(60, ⌈(P + n − 200) ÷ 8⌉ × 60)` วินาที · ชุดด่วนไม่ถูกนับและไม่ถูกปฏิเสธด้วยกติกานี้ | • เส้น 200: `P + n` = 199 → รับ · 200 → รับ · 201 → `429` และ `Retry-After: 60`<br>• เส้นกลุ่มละ 8 ของ `Retry-After`: `P + n` = 208 → 60 · 209 → 120 · 216 → 120 · 217 → 180 |
| **G7** | ลำดับสถานะ | รายการที่เข้าหลายเงื่อนไข ใช้สถานะที่สำคัญที่สุด `INVALID` > `ALERT` > `WARN` > `OK` | • `a0_f0_s0` (R2 `ALERT` + R4 `INVALID`) → `INVALID`<br>• `a30_f15_s1` (R3 `WARN` + R4 `INVALID`) → `INVALID`<br>• `a5_f3_s1` (R1 `ALERT` เพราะ T 9 + R3 `WARN`) → `ALERT` |
| **G8** | การแก้ผล | เฉพาะผู้ตรวจทาน · เหตุผล ≥ 10 ตัวอักษร · เก็บสถานะเดิม ผู้แก้ เวลา | • เส้น 10 ตัวอักษร: 9 → ปฏิเสธ (`override-error`) · 10 → รับ · 11 → รับ |
| **G9** | อัตราปกติรายวัน | `OK ÷ (OK + WARN + ALERT) × 100` ปัดครึ่งขึ้นทศนิยม 1 ตำแหน่ง · ใช้สถานะหลังแก้ · ไม่นับ `INVALID` และ `ERROR` · ตัวหาร 0 → `NA` · วันของรายการ = วันที่ส่งตาม Asia/Bangkok · คำนวณแบบจำนวนเต็ม `rate10 = ⌊(2000 × OK + D) ÷ (2 × D)⌋` เมื่อ `D = OK + WARN + ALERT` | • ตัวหาร: `D = 0` → `NA` · `3 OK / D 5` → `60.0` · `1 OK / D 16` (6.25%) → `6.3` (ปัดครึ่งขึ้น)<br>• การปัดทศนิยมที่ขอบ 0.05: 0.04% → `0.0` · 0.05% → `0.1` · 0.06% → `0.1` |
| **G10** | สีแดงในรายงาน | อัตราปกติ (ค่าที่ปัดแล้ว) **ต่ำกว่า 60.0** → `data-alert="red"` · คือ `rate10 < 600` · `NA` ไม่แดง | • เส้น 60.0: 59.9 → `red` · 60.0 → `none` · 60.1 → `none` |
| **G11** | ไฟล์ CSV | คอลัมน์ตามลำดับ `date,unit,total,ok,warn,alert,invalid,error,ok_rate` | • ลำดับ 9 คอลัมน์ตรงทุกตัว · `total = ok + warn + alert + invalid + error` · ตัวเลขตรงกับ `report-row` |
| **G12** | สิทธิ์ | • พนักงานขาย: ส่งงานและดูผลเฉพาะเขตตัวเอง<br>• หัวหน้าเขตขาย: ดูทุกเขต แก้ผล ดูรายงาน<br>• เจ้าหน้าที่ไอที: ดู `/telemetry` อย่างเดียว | • `staff2` ดูรายการของ `U1` → ไม่เห็น · `admin1` ส่งงาน/แก้ผล → `403`/redirect · `staff1` เปิด `/telemetry` → `403`/redirect |

### 2.2 กติกาเฉพาะโจทย์ CoolerCheck (R1–R4)

| รหัส | เรื่อง | เงื่อนไข | สถานะ | ค่าขอบ 3 จุด (ชื่อไฟล์ในโหมดจำลอง) |
|---|---|---|---|---|
| **R1** | สต็อกรวม | `T ≥ 20` → `OK` · `10 ≤ T ≤ 19` → `WARN` · `T < 10` → `ALERT` | `OK` / `WARN` / `ALERT` | • **เส้น T = 20:** `a7_f6_s6` (T 19) → `WARN` · `a8_f6_s6` (T 20) → `OK` · `a9_f6_s6` (T 21) → `OK`<br>• **เส้น T = 10:** `a3_f3_s3` (T 9) → `ALERT` · `a4_f3_s3` (T 10) → `WARN` · `a5_f3_s3` (T 11) → `WARN` |
| **R2** | ยี่ห้อหมด | `N = 0` | `ALERT` | • **เส้น N = 1:** `a12_f12_s0` (N 0) → `ALERT` · `a12_f12_s1` (N 1) → `WARN` · `a12_f12_s2` (N 2) → `WARN` |
| **R3** | ยี่ห้อใกล้หมด | `N = 1` หรือ `N = 2` | อย่างน้อย `WARN` | • **เส้น N = 3:** `a12_f12_s2` (N 2) → `WARN` · `a12_f12_s3` (N 3) → `OK` · `a12_f12_s4` (N 4) → `OK` |
| **R4** | ภาพใช้ไม่ได้ | `T = 0` หรือ `T > 45` | `INVALID` | • **เส้น T = 45:** `a20_f18_s6` (T 44) → `OK` · `a20_f19_s6` (T 45) → `OK` · `a20_f20_s6` (T 46) → `INVALID`<br>• **เส้น T = 1:** `a0_f0_s0` (T 0) → `INVALID` · `a1_f0_s0` (T 1) → `ALERT` (R1 · R2) · `a1_f1_s0` (T 2) → `ALERT` (R1 · R2) |

รายการที่ไม่เข้ากติกาใดเลย = `OK` · ชื่อไฟล์แบบอื่น (เช่น `cooler.jpg`) → mock ตอบ `a8_f8_s8` (T 24 · N 8) → `OK`

---

## 3. Non-Functional Requirements (NFR · 8 ข้อ)

| รหัส | หมวด | ข้อกำหนดและเกณฑ์ตัวเลข |
|---|---|---|
| **NFR-01** | Serving SLO | ทุกขั้นโหลด (warm-up 10 วินาที + วัด 60 วินาที ผ่าน `http://127.0.0.1:8080` · closed-loop think time 0 · ภาพ 1920×1080 จากชุดวัดผลลับโดยไม่ย่อ) ผ่านเมื่อ **p95 ของ `latency_ms` ≤ 1,000 ms** (nearest-rank บนคำขอที่สำเร็จ) **และ error rate < 1%** · timeout ต่อคำขอ 60 วินาที |
| **NFR-02** | คุณภาพของโมเดล | บนชุดวัดผลลับ 200 ภาพ: **`status_agreement` ของโมเดลที่เทรน ≥ 80.0** และ **`trained − baseline` ≥ 5.0 จุดร้อยละ** โดย baseline = checkpoint จบ epoch ที่ 3 ของการเทรนรอบเดียวกัน · ใช้ `conf_threshold` และ `imgsz` เดียวกันทั้ง 2 รุ่น |
| **NFR-03** | ความพร้อมใช้งานและ Failover | แบบที่ 3 หยุด process กลุ่ม GPU 1 (พอร์ต `82xx`) ที่วินาทีที่ 30 (±2) ของการทดสอบ 90 วินาที → **error ของช่วง [40, 90) = 0** · NGINX `proxy_next_upstream error timeout non_idempotent` · โหมดจำลอง `docker compose stop mock-ai-1` + รอ 10 วินาที → ส่ง 20 รายการได้สถานะที่ไม่ใช่ `ERROR` ครบ 20 |
| **NFR-04** | เวลาเปิดระบบและความเร็วโหมดจำลอง | `cd hw/app && cp .env.example .env && docker compose up -d --build` แล้ว `GET http://127.0.0.1:3430/api/health` ตอบ `200 {"status":"ok"}` ภายใน **600 วินาที** · ชุด 30 รายการได้สถานะสุดท้ายครบภายใน **60 วินาที** (`MOCK_DELAY_MS=200`) |
| **NFR-05** | ความปลอดภัย | ทุกคำขอจาก Dispatcher ไป NGINX แนบ `Authorization: Bearer <AI_API_KEY>` และ NGINX ตอบ `401` เมื่อไม่มีหรือไม่ตรง · ไม่ commit `.env` · token · storage state · ไม่พิมพ์ key ลงล็อก · session cookie `HttpOnly` + `SameSite=Lax` · Test API ต้อง `ENABLE_TEST_API=1` และ `X-Test-Key` · ภาพของร้านค้าไม่ถูกส่งออกนอกเครื่องเราและเครื่องที่เช่า |
| **NFR-06** | ความถูกต้องของข้อมูลและการตรวจย้อน | Outbox ใช้ `FOR UPDATE SKIP LOCKED` และ advisory lock กัน race ของ G4/G6 · `overrides` เพิ่มอย่างเดียว · `original_status` เขียนครั้งเดียว · `X-Request-Id`/`X-Upstream` บันทึกตามที่ NGINX ส่ง ไม่สร้างเอง · ล็อก NGINX ใช้ `log_format hw` ช่องสุดท้าย `<STUDENT_TAG>` ไฟล์เดียวต่อเนื่องไม่หมุน |
| **NFR-07** | ทำซ้ำได้และกันข้อมูลรั่ว | seed ทุกไลบรารี = `SEED` จาก nonce · ไม่ใช้ Test Set (216 ภาพ) หรือชุดวัดผลลับในการเทรน เลือก checkpoint หรือเลือก `conf_threshold` · ช่วง `train` ≤ **60 นาที** และ ≥ **10 epoch** · `selected_checkpoint` เลือกจาก Validation เท่านั้น |
| **NFR-08** | ทดสอบอัตโนมัติได้ | ทุกหน้ามี `data-testid` และ `data-*` ครบตามข้อกำหนดของเว็บเพื่อการตรวจ · `/results` ≥ 300 แถวไม่แบ่งหน้า · ค่าคงที่ของกติกาอยู่ใน `web/lib/rules.ts` ไฟล์เดียว มี unit test ครบทุกค่าขอบของ R1–R4 และ G1–G10 |

---

## 4. ตาราง User Story → Requirement

ทุกเรื่องระดับ **Must** มี Requirement ≥ 1 ข้อ

| User Story | ระดับ | FR | BR | NFR |
|---|---|---|---|---|
| **US-01** เข้าสู่ระบบตามบทบาทและเขต | Must | FR-01, FR-10 | G12 | NFR-05, NFR-08 |
| **US-02** ส่งภาพเป็นชุด 1–30 รูป | Must | FR-02, FR-03 | G1 | NFR-04, NFR-06 |
| **US-03** ตรวจชนิดและขนาดไฟล์ | Must | FR-02 | G2 | NFR-05 |
| **US-04** ชุดด่วนไม่เกิน 5 รูป | Must | FR-02, FR-03 | G3 | NFR-06 |
| **US-05** ด่วนแซงคิวแบบ 4 : 1 | Must | FR-04 | G4 | NFR-06 |
| **US-06** เพดานคิว 200 และ 429 | Must | FR-02, FR-03 | G6 | NFR-06 |
| **US-07** ลองซ้ำไม่เกิน 3 ครั้ง | Must | FR-04 | G5 | NFR-03 |
| **US-08** นับขวดและสถานะจากขวดรวม | Must | FR-05, FR-06, FR-14 | R1, G7 | NFR-02 |
| **US-09** ยี่ห้อหมด | Must | FR-05 | R2, G7 | NFR-02 |
| **US-10** ยี่ห้อใกล้หมด | Must | FR-05 | R3, G7 | NFR-02 |
| **US-11** ภาพใช้ไม่ได้และลำดับสถานะ | Must | FR-05 | R4, G7 | NFR-08 |
| **US-12** ดูผลของเขตตัวเอง | Must | FR-06, FR-10 | G12 | NFR-08 |
| **US-13** แก้สถานะพร้อมเหตุผล | Must | FR-07, FR-10 | G8, G12 | NFR-06 |
| **US-14** รายงานรายวันและสีแดง | Must | FR-08 | G9, G10, G12 | NFR-08 |
| **US-15** CSV | Must | FR-08 | G11 | NFR-08 |
| **US-16** `/telemetry` สำหรับไอที | Must | FR-09, FR-10 | G12 | NFR-03, NFR-05 |
| **US-17** ความแม่นของโมเดลและเทียบ baseline | Must | FR-14, FR-15 | R1–R4, G7 | NFR-02, NFR-07 |
| **US-18** ตอบเร็วแทบทันที | Should | FR-06, FR-15 | G5 | NFR-01 |
| **US-19** API key และ Failover 2 GPU | Should | FR-04, FR-12, FR-15 | G5 | NFR-03, NFR-05 |
| **US-20** กรองรายการ `ALERT` | Could | FR-06 | G12 | NFR-08 |
