# EXPLORATION · CoolerCheck (ข้อ 10 · แทร็ก A)

- วันที่ 2026-12-15 (Asia/Bangkok) · ผู้สำรวจ: Claude Code (Claude Opus 5.5) ตามที่ผู้สอบสั่ง · เครื่องมือ `playwright-cli` (session `c1` `c3` `c3b` `c4a` `r-staff1` `r-staff2` `r-admin1`)
- เว็บ: `hw/app` โหมดจำลอง (`docker compose -p cwn-a-e2e up -d`) · เริ่มทุก charter หลัง `POST /api/test/reset`
- ไฟล์อัปโหลดสร้างด้วย `exploration/make_files.py` (ไม่ commit ตัวไฟล์ เพราะมีไฟล์ขนาดราว 5 MB 2 ไฟล์) · ภาพหน้าจอใน `exploration/*.png` · snapshot ดิบของ `playwright-cli` ใน `exploration/.playwright-cli/`
- รูปแบบ: ทุกข้อเขียน **ผลที่คาด** (คัดจาก `CHARTERS.md` ซึ่งเขียนก่อนเปิดเว็บ) ก่อน **ผลที่พบ**

## สรุป

| Charter | ข้อที่ตรวจ | ตรงที่คาด | สิ่งที่พบที่ต้องแก้ |
| --- | --- | --- | --- |
| C1 ส่งงานและดูสถานะ | 8 ไฟล์ค่าขอบ + `data-*` + `build-stamp` | 8/8 สถานะ · `data-*` ครบ | `build-stamp` แสดง `commit=nogit` → **แก้แล้ว** |
| C2 ตรวจชุดก่อนรับ | G1 0/30/31 · G2 ชนิด/5,242,880/5,242,881 · G3 5/6 | 8/8 | — |
| C3 แก้ผล รายงาน สิทธิ์ | G8 9/10 · G9 · G10 60.0/50.0 · G11 CSV · G12 4 บทบาท × 4 หน้า | ทุกข้อ | — (ข้อสังเกตเรื่องการนับตัวอักษรไทย) |
| C4 คิว ลำดับ ลองซ้ำ Failover | G4 · G5 · G6 · `/telemetry` · หยุด `mock-ai-1` | ทุกข้อ | — |

## C1 · ส่งงานและดูสถานะ (`staff1`)

**ผลที่คาด:** `a7_f6_s6` `WARN` · `a8_f6_s6` `OK` · `a12_f12_s0` `ALERT` · `a12_f12_s2` `WARN` · `a20_f20_s6` `INVALID` · `a0_f0_s0` `INVALID` · `a3_f3_s3` `ALERT` · `cooler_photo` `OK` · ทุกแถวมี `data-*` ครบ 9 ตัว · `build-stamp` มี `hw-3a-omhr9x` · `mock` · commit แบบสั้น

**ผลที่พบ:** ส่ง 8 ไฟล์ในชุดเดียวผ่าน `submit-files` → `/results` (ใหม่อยู่บน) ได้ทุกแถวภายใน 6 วินาที

| `data-item` | `data-status` | `data-seq` | `data-attempts` | `data-upstream` |
| --- | --- | --- | --- | --- |
| `a7_f6_s6.jpg` | `WARN` | 1 | 1 | `172.25.0.3:8101` |
| `a8_f6_s6.jpg` | `OK` | 2 | 1 | `172.25.0.3:8101` |
| `a12_f12_s0.jpg` | `ALERT` | 3 | 1 | `172.25.0.3:8101` |
| `a12_f12_s2.jpg` | `WARN` | 4 | 1 | `172.25.0.3:8101` |
| `a20_f20_s6.jpg` | `INVALID` | 5 | 1 | `172.25.0.4:8201` |
| `a0_f0_s0.jpg` | `INVALID` | 6 | 1 | `172.25.0.4:8201` |
| `a3_f3_s3.jpg` | `ALERT` | 7 | 1 | `172.25.0.4:8201` |
| `cooler_photo.jpg` | `OK` | 8 | 1 | `172.25.0.4:8201` |

- ทุกแถวมี `data-item` · `data-unit=U1` · `data-urgent=false` · `data-status` · `data-original-status` · `data-seq` · `data-attempts` · `data-upstream` · `data-request-id` (32 ตัวอักษรฐาน 16) · ภาพ `exploration/c1-results.png`
- **พบปัญหา:** `build-stamp` แสดง `commit=nogit` ทั้งที่ README ต้องการรหัส commit แบบสั้น (ต้องเห็นในฉาก GPU ทุกฉาก) · สาเหตุ: container `web` ไม่มีทั้ง `GIT_COMMIT` และ `.git` · **แก้:** `docker-compose.yml` mount `../../.git:/app/.git:ro` ให้ `web` · ตรวจซ้ำ: `build-stamp` แสดง `commit=9ee133d` = `git rev-parse --short HEAD` ของ repository
- ข้อสังเกตเล็ก: console มี error `favicon.ico` 404 (ไม่กระทบการทำงาน)

## C2 · ตรวจชุดก่อนรับ (G1 · G2 · G3)

**ผลที่คาด:** ไฟล์ข้อความ → ปฏิเสธทั้งชุด · 5,242,880 ไบต์ → รับ · 5,242,881 ไบต์ → ปฏิเสธทั้งชุด · ด่วน 5 → รับ · ด่วน 6 → ปฏิเสธ · ชุดที่ถูกปฏิเสธไม่มีแถวใดเกิด · ข้อความอยู่ใน `submit-error`

**ผลที่พบ:** (นับแถวใน `/results` หลังส่งทุกครั้ง)

| ชุดที่ส่ง | `submit-error` | แถวใน `/results` |
| --- | --- | --- |
| `not_image.jpg` + `a8_f6_s6.jpg` | ไฟล์ not_image.jpg ไม่ใช่ภาพ JPG หรือ PNG ไม่บันทึกทั้งชุด | 8 → 8 |
| `big_5mib_plus1.jpg` (5,242,881 ไบต์) + `a8_f6_s6.jpg` | ไฟล์ big_5mib_plus1.jpg ขนาด 5,242,881 ไบต์ เกิน 5,242,880 ไบต์ ไม่บันทึกทั้งชุด | 8 → 8 |
| `exact_5mib_a9_f9_s9.jpg` (5,242,880 ไบต์) | (ไม่มี) | 8 → 9 |
| ด่วน 6 ไฟล์ | ชุดด่วนส่งได้ไม่เกิน 5 ไฟล์ (เลือกมา 6 ไฟล์) ไม่บันทึกทั้งชุด | 9 → 9 |
| ด่วน 5 ไฟล์ | (ไม่มี) | 9 → 14 · `data-urgent=true` 5 แถว |
| ปกติ 31 ไฟล์ | ส่งได้ชุดละไม่เกิน 30 ไฟล์ (เลือกมา 31 ไฟล์) ไม่บันทึกทั้งชุด | 14 → 14 |
| ปกติ 30 ไฟล์ | (ไม่มี) | 14 → 44 |
| ไม่เลือกไฟล์ (0) | ต้องเลือกภาพอย่างน้อย 1 ไฟล์ | 44 → 44 |

- ภาพ `exploration/c2-submit-error.png` · `POST /api/submit` โดยไม่มี session → `401`

## C3 · แก้ผล รายงาน และสิทธิ์ (G8 · G9–G11 · G12)

**ผลที่คาด:** `reviewer1` เห็น `override-open` · เหตุผล 9 → ปฏิเสธ · 10 → รับ · `data-original-status` คงเดิม · `/report` วันนี้ · < 60.0 แดง · `INVALID` ไม่นับ · CSV ตรง `report-row` · `staff` ไม่เห็นปุ่มแก้ผลและไม่เห็นเขตอื่น · `admin1` เข้า `/telemetry` ได้อย่างเดียว

**ผลที่พบ:**

- `/report` เปิดมาเป็น `2026-12-15` · U1: `total=44` OK 38 · WARN 2 · ALERT 2 · INVALID 2 → `data-ok-rate=90.5` (= 38 ÷ 42 คิดมือได้ 90.476 → 90.5 · INVALID ไม่อยู่ในตัวหาร) · U2 ไม่มีรายการ → `NA` · `none`
- แก้ผล `a7_f6_s6` ด้วยเหตุผล `shelf low` (9 ตัว) → `override-error` "เหตุผลต้องยาวอย่างน้อย 10 ตัวอักษร" สถานะไม่เปลี่ยน · `shelf low!` (10 ตัว) → รับ `data-status=ALERT` `data-original-status=WARN` · ภาพ `exploration/c3-override-error.png`
- หลังแก้ 2 รายการ U1 เป็น `88.1` (= 37 ÷ 42) ตรงกับที่คิดมือ
- เส้น 60.0: `staff2` ส่ง OK 3 + ALERT 2 → U2 `60.0` `none` · ส่ง ALERT อีก 1 → `50.0` `red` · ภาพ `exploration/c3-report-red.png`
- `report-export-csv` ดาวน์โหลด `coolercheck-report-2026-12-15.csv`: หัว `date,unit,total,ok,warn,alert,invalid,error,ok_rate` · แถว `2026-12-15,U1,44,37,2,3,2,0,88.1` และ `2026-12-15,U2,6,3,0,3,0,0,50.0` ตรงกับ `report-row`
- สิทธิ์ (4 หน้า × 3 บัญชี):

| บัญชี | `/results` | `/report` | `/telemetry` | `/submit` |
| --- | --- | --- | --- | --- |
| `staff1` | 44 แถว เฉพาะ U1 · ปุ่มแก้ผล 0 | → `/login?denied=%2Freport` | → `/login?denied=%2Ftelemetry` | เข้าได้ |
| `staff2` | 6 แถว เฉพาะ U2 · ปุ่มแก้ผล 0 | → `/login?denied=…` | → `/login?denied=…` | เข้าได้ |
| `admin1` | → `/login?denied=%2Fresults` | → `/login?denied=…` | เข้าได้ | → `/login?denied=%2Fsubmit` |

- **ข้อสังเกต (ไม่ใช่บั๊ก):** ครั้งแรกลองเหตุผลภาษาไทย "ตู้ว่างครึ่งหนึ่ง" ที่ตาเห็นเหมือน 9 ตัว แต่มี 17 code point (สระและวรรณยุกต์นับแยก) ระบบรับ ซึ่งถูกต้องตาม README หัวข้อกติกากลาง ("จำนวนตัวอักษรนับเป็น Unicode code point หลังตัดช่องว่างหัวท้าย · สระและวรรณยุกต์ไทยนับเป็น 1 ตัวอักษรต่อ 1 ตัว") และ `DESIGN.md` (`[...reason.trim()].length`) · Test Case ของ G8 จึงต้องใช้ข้อความที่นับ code point ได้ชัด เช่นภาษาอังกฤษ

## C4 · คิว ลำดับ ลองซ้ำ และ Failover (G4 · G5 · G6 · `/telemetry`)

**ผลที่คาด:** หยุด Dispatcher → ปกติ 4 + ด่วน 5 → เปิด → `data-seq` 1–4 ด่วน · 5 ปกติ · 6 ด่วน · `fail2` → `OK` attempts 3 · `poison` → `ERROR` attempts 3 · ค้าง 200 → ใบที่ 201 ปฏิเสธ `429` + `Retry-After` · ด่วนยังรับ · `upstream-row` 2 แถว · หยุด `mock-ai-1` → `down` งานใหม่ไม่เป็น `ERROR`

**ผลที่พบ:**

- G4: ลำดับ `data-seq` = `1:U 2:U 3:U 4:U 5:N 6:U 7:N 8:N 9:N`
- G5: `fail2_a9_f9_s9.jpg` `OK` attempts 3 · `poison.jpg` `ERROR` attempts 3 · `a8_f6_s6.jpg` ชุดเดียวกัน `OK` attempts 1
- G6: หยุด Dispatcher แล้วส่ง 30 × 6 + 20 = 200 ใบผ่านหน้าเว็บ → ใบที่ 201 `submit-error` "คิวงานปกติเต็ม (ค้าง 200 + ส่ง 1 เกินเพดาน) กรุณาลองใหม่ในอีก 60 วินาที ไม่บันทึกทั้งชุด" · API ตอบ `429` + `retry-after: 60` · ชุดด่วน 1 ใบยังรับ · ภาพ `exploration/c4-g6-429.png`
- `/telemetry` (`admin1`) หลังส่ง 10 ใบ: `telemetry-pending` 0 · `172.25.0.3:8101 up count=6` · `172.25.0.4:8201 up count=4`
- Failover: `docker compose stop mock-ai-1` → รอ 10 วินาที → ส่งอีก 10 ใบ → `172.25.0.3:8101 up count=16` · `172.25.0.4:8201 down count=4` · 20 แถว `ERROR` 0 · attempts สูงสุด 1 (NGINX ส่งต่อให้ upstream ที่เหลือเอง) · ภาพ `exploration/c4-telemetry-failover.png` · เปิด `mock-ai-1` กลับหลังจบ

## สิ่งที่ส่งต่อให้ Test Plan

1. Test Case ของ G8 ใช้เหตุผลภาษาอังกฤษ 9 / 10 / 11 ตัว (นับ code point ชัด)
2. ตรวจ `build-stamp` ว่ามี commit 7 ตัว (ไม่ใช่ `nogit`)
3. ค่าขอบ G10 59.9 / 60.0 / 60.1 ต้องสร้างข้อมูลด้วยตัวหารที่ทำให้ได้ค่านั้นพอดี (เช่น 599 ÷ 1000 ไม่ได้ในชุดเดียว · ใช้การแก้ผลช่วย) — การสำรวจนี้เห็นแค่ 60.0 และ 50.0
