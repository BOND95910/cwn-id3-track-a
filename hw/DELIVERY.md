# DELIVERY · CoolerCheck (ข้อ 10 · แทร็ก A · `hw-3a-omhr9x`)

สร้างจากไฟล์ใน repository ด้วย `hw/test/e2e/make_delivery.py` (ไม่ได้พิมพ์ตัวเลขเอง) · ที่มา: `test/TEST-PLAN.md` หัวข้อ 3.3 · `docs/REQUIREMENTS.md` · `test/TEST-REPORT.md` (ผลรอบ D4 และหัวข้อ 4.1 หลังแก้) · `results/serving/summary.json` · `results/train/COMPARE.md`

## 1. สรุปผู้บริหาร

**ข้อสรุป: ส่งมอบได้ (ship)** · เหตุผลอยู่ในหัวข้อ 5

- **ทดสอบเว็บ (หลังแก้):** Must 66 จาก 66 · Should 14 จาก 14 · ข้อบกพร่องที่ยังเปิด 0 ข้อ · รอบ D4 ผ่าน Must 64 จาก 66 (ไม่ผ่าน TC-G12-3, TC-TEL-1 ซึ่งแก้แล้วใน `35775c0`)
- **Serving บน 2 GPU:** ความจุ c1 64 · c2 96 · c3 192 ผู้ใช้พร้อมกัน (p95 ≤ 1000 ms และ error < 1%) · Failover 96 ผู้ใช้ error 0 รายการ (ผ่าน)
- **โมเดล:** `status_agreement` บน Validation 96.7 เทียบ baseline 82.1 (+14.6 จุด) · คะแนนบนชุดวัดผลลับ 200 รายการคำนวณโดย `hw_checker` จากเฉลยลับ (ผู้ส่งไม่มีเฉลย) · ดูด้วยตา 20 รายการพบสถานะผิด 3 รายการ (นับเกินทั้งหมด)

## 2. User Story → Requirement → Test Case → ผล

Must ครบ 17 เรื่อง (US-01 ถึง US-17) · ผล = จำนวน Test Case ที่ผ่าน · "หลังแก้" คือรอบ `test/e2e/results-postfix.json` + TC-ART-1 รอบแยกหลังจบระยะ M (TEST-REPORT หัวข้อ 4.1)

| User Story | ระดับ | Requirement (FR · BR · NFR) | Test Case | ผลรอบ D4 | ผลหลังแก้ | หมายเหตุ |
|---|---|---|---|---|---|---|
| US-01 เข้าสู่ระบบตามบทบาทและเขต | Must | FR-01, FR-10 · G12 · NFR-05, NFR-08 | TC-AUTH-1 · TC-AUTH-2 | 2/2 | **2/2** |  |
| US-02 ส่งภาพเป็นชุด 1–30 รูป | Must | FR-02, FR-03 · G1 · NFR-04, NFR-06 | TC-G1-1 · TC-G1-2 · TC-G1-3 · TC-G1-4 · TC-OUT-1 | 5/5 | **5/5** |  |
| US-03 ตรวจชนิดและขนาดไฟล์ | Must | FR-02 · G2 · NFR-05 | TC-G2-1 · TC-G2-2 · TC-G2-3 · TC-G2-4 | 4/4 | **4/4** |  |
| US-04 ชุดด่วนไม่เกิน 5 รูป | Must | FR-02, FR-03 · G3 · NFR-06 | TC-G3-1 · TC-G3-2 · TC-G3-3 · TC-G3-4 · TC-G6-4 | 5/5 | **5/5** |  |
| US-05 ด่วนแซงคิวแบบ 4 : 1 | Must | FR-04 · G4 · NFR-06 | TC-G4-1 · TC-G4-2 | 2/2 | **2/2** |  |
| US-06 เพดานคิว 200 และ 429 | Must | FR-02, FR-03 · G6 · NFR-06 | TC-G6-1 · TC-G6-2 · TC-G6-3 · TC-G6-4 · TC-G6-5 | 5/5 | **5/5** |  |
| US-07 ลองซ้ำไม่เกิน 3 ครั้ง | Must | FR-04 · G5 · NFR-03 | TC-G5-1 · TC-G5-2 · TC-G5-3 · TC-G5-4 · TC-G5-5 · TC-G5-6 | 6/6 | **6/6** |  |
| US-08 นับขวดและสถานะจากขวดรวม | Must | FR-05, FR-06, FR-14 · R1, G7 · NFR-02 | TC-R1-1 · TC-R1-2 · TC-R1-3 · TC-R1-4 · TC-R1-5 · TC-R1-6 · TC-MOCK-1 | 7/7 | **7/7** |  |
| US-09 ยี่ห้อหมด | Must | FR-05 · R2, G7 · NFR-02 | TC-R2-1 | 1/1 | **1/1** |  |
| US-10 ยี่ห้อใกล้หมด | Must | FR-05 · R3, G7 · NFR-02 | TC-R3-1 · TC-R3-2 · TC-R3-3 · TC-R3-4 | 4/4 | **4/4** |  |
| US-11 ภาพใช้ไม่ได้และลำดับสถานะ | Must | FR-05 · R4, G7 · NFR-08 | TC-R4-1 · TC-R4-2 · TC-R4-3 · TC-R4-4 · TC-R4-5 · TC-R4-6 · TC-PRI-1 · TC-PRI-2 · TC-PRI-3 | 9/9 | **9/9** |  |
| US-12 ดูผลของเขตตัวเอง | Must | FR-06, FR-10 · G12 · NFR-08 | TC-G12-1 · TC-G12-2 · TC-RES-1 | 3/3 | **3/3** |  |
| US-13 แก้สถานะพร้อมเหตุผล | Must | FR-07, FR-10 · G8, G12 · NFR-06 | TC-G8-1 · TC-G8-2 · TC-G8-3 · TC-G8-4 · TC-G8-5 · TC-G8-6 · TC-G9-3 · TC-G12-4 | 8/8 | **8/8** |  |
| US-14 รายงานรายวันและสีแดง | Must | FR-08 · G9, G10, G12 · NFR-08 | TC-G9-1 · TC-G9-2 · TC-G9-3 · TC-G9-4 · TC-G10-1 · TC-G10-2 · TC-G10-3 · TC-G12-4 | 8/8 | **8/8** |  |
| US-15 CSV | Must | FR-08 · G11 · NFR-08 | TC-G11-1 | 1/1 | **1/1** |  |
| US-16 `/telemetry` สำหรับไอที | Must | FR-09, FR-10 · G12 · NFR-03, NFR-05 | TC-TEL-1 · TC-G12-2 · TC-G12-3 | 1/3 | **3/3** | TC-TEL-1 ไม่ผ่านในรอบ D4 · แก้ `35775c0` · TC-G12-3 ไม่ผ่านในรอบ D4 · แก้ `35775c0` |
| US-17 ความแม่นของโมเดลและเทียบ baseline | Must | FR-14, FR-15 · R1–R4, G7 · NFR-02, NFR-07 | TC-ART-1 | 1/1 | **1/1** | NFR-02 บน Validation: 96.7 vs baseline 82.1 (+14.6) · ชุดลับตรวจโดย `hw_checker` · TC-ART-1 ไม่อยู่ในรอบ D4 · ผลมาจากรอบแยกหลังจบระยะ M (`test/e2e/results-art.json`) |
| US-18 ตอบเร็วแทบทันที | Should | FR-06, FR-15 · G5 · NFR-01 | TC-G1-3 | 1/1 | **1/1** | NFR-01 p95 ที่ความจุ: c1 879 ms · c2 956 ms · c3 843 ms |
| US-19 API key และ Failover 2 GPU | Should | FR-04, FR-12, FR-15 · G5 · NFR-03, NFR-05 | TC-LB-1 · TC-FO-1 · TC-SEC-1 | 3/3 | **3/3** | Failover บน GPU: error 0 จาก 25807 คำขอ |
| US-20 กรองรายการ `ALERT` | Could | FR-06 · G12 · NFR-08 | — | — | — | นอกขอบเขตรุ่นนี้ (TEST-PLAN หัวข้อ 1.1) |

## 3. ผล Serving (`results/serving/summary.json` · รายละเอียด `results/serving/SERVING.md` · ขั้น C1 `results/deploy/E2E.md`)

SLO: p95 ≤ 1000 ms และ error < 1% · warm-up 10 วินาที + วัด 60 วินาทีต่อขั้น

| ชุดตั้งค่า | ความจุ (ผู้ใช้พร้อมกัน) | p95 ที่ความจุ (ms) | error ที่ความจุ (%) | throughput ที่ความจุ (คำขอ/วินาที) |
|---|---:|---:|---:|---:|
| c1 | 64 | 879 | 0.0 | 81.1 |
| c2 | 96 | 956 | 0.0 | 115.8 |
| c3 | 192 | 843 | 0.0 | 390.2 |

Failover (หยุดกลุ่ม GPU 1 ที่วินาทีที่ 30 · 96 ผู้ใช้): error ช่วง 0–30 วิ 0/12002 · 30–40 วิ 0/2224 · 40–90 วิ 0/11581 · ผ่าน

## 4. สิ่งที่ยังไม่ผ่านและข้อจำกัด

- **ข้อบกพร่องของเว็บที่ยังเปิด:** 0 ข้อ
- **TC-G12-3 (ปิดแล้ว):** ไม่ผ่านในรอบ D4 · เว็บผิด ระดับ Low · แก้ใน `35775c0` และรันซ้ำผ่าน (`test/e2e/failure-classes.json`)
- **TC-TEL-1 (ปิดแล้ว):** ไม่ผ่านในรอบ D4 · เว็บผิด ระดับ Low · แก้ใน `35775c0` และรันซ้ำผ่าน (`test/e2e/failure-classes.json`)
- **คุณภาพบนชุดวัดผลลับ:** ยังไม่รู้คะแนนจริงจนกว่า `hw_checker` ตรวจกับเฉลยลับ · จากการดูด้วยตา 20 รายการ สถานะผิด 3 รายการ (`results/train/COMPARE.md` หัวข้อ 2)
- **US-20 กรองรายการ `ALERT` (Could):** นอกขอบเขตรุ่นนี้ (TEST-PLAN หัวข้อ 1.1)

## 5. ข้อสรุปส่งมอบตาม Exit Criteria

| เงื่อนไข | ผล | ที่มา |
|---|---|---|
| Exit Criteria E1–E7 ของรอบ D4 | ไม่ผ่าน E1 (Must 64/66) | `test/TEST-REPORT.md` หัวข้อ 4 |
| Exit Criteria หลังแก้ | ผ่านครบ (Must 66/66 · Should 14/14) | `test/TEST-REPORT.md` หัวข้อ 4.1 |
| NFR-01 Serving SLO ที่ความจุทั้ง 3 ชุด + Failover | ผ่าน | `results/serving/summary.json` |
| NFR-02 บน Validation (≥ 80.0 และ ≥ +5.0 จุด) | ผ่าน (96.7 · +14.6) | `results/train/COMPARE.md` |

**ส่งมอบได้ (ship):** รอบ D4 ไม่ผ่าน E1 เพราะข้อบกพร่องของเว็บ 2 ข้อ ซึ่งแก้แล้วและรันทั้งแผนซ้ำผ่านครบตาม Exit Criteria (TEST-REPORT 4.1) · Serving ผ่าน SLO ทุกชุดและ Failover ไม่มี error · โมเดลผ่านเกณฑ์ NFR-02 บน Validation · ความเสี่ยงที่เหลือคือคะแนนจริงบนชุดวัดผลลับ ซึ่งผู้ส่งตรวจเองไม่ได้

## 6. commit ที่ส่ง (`hw_final_commit`)

commit ใส่ hash ของตัวเองไม่ได้ จึงใช้วิธีนี้: commit สุดท้ายที่มีเนื้อหางาน = **X** · commit ถัดไปแก้เฉพาะ `submission.json` ให้ `hw_final_commit` = X และเป็น commit ที่ติด tag `hw-final` · ระหว่าง X กับ commit ที่ติด tag ต่างกันแค่ `submission.json`
