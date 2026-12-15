# DECISION.md — ค่าเทรนและ serve ของ CoolerCheck (บล็อก B02 · ข้อ 10 · แทร็ก A)

ป้ายเครื่อง hw-3a-omhr9x · nonce omhr9xwcstrx · SEED 4201905768

ค่าชุดนี้มาจากการประเมินด้วยตัวเลขเชิงประมาณ ยังไม่ได้วัดบนเครื่องเช่า ตัวเลขเวลาในเอกสารจึงเป็นค่าประมาณ ให้ยืนยันด้วยการรันจริงตามหัวข้อ 5

## 1. ค่าที่ตัดสิน (ค่าเดียว)

| พารามิเตอร์ | ค่า |
|---|---|
| โมเดลตั้งต้น | `yolo11s.pt`, 3 คลาส: cola=0 · fanta=1 · sprite=2 (ยึดชื่อคลาสตาม `data.yaml`) |
| **imgsz** | **1280** (ใช้ค่าเดียวกันตอนเทรน, วัด Validation, baseline และ serving) |
| **epochs** | **24** (≥ 10) หยุดตาม `epochs=24` เท่านั้น **ห้ามใช้ `time=`** |
| **batch** | **16** (คงที่, ไม่ใช้ `-1`/AutoBatch เพื่อให้ผลทำซ้ำได้) |
| seed | `seed=4201905768`, `deterministic=True` |
| GPU | `device=0` (GPU 1 ใบเท่านั้น), `workers=8`, `cache=ram` |
| optimizer / schedule | `optimizer=auto`, `cos_lr=True`, `close_mosaic=5`, `patience=0`, `amp=True` |
| augmentation | ค่าเริ่มต้นของ Ultralytics แต่ `fliplr=0.5`, `flipud=0.0`. ห้ามใช้ Test Set |
| baseline | `save_period=1` แล้วคัดลอก `weights/epoch3.pt` (จบ epoch 3 นับจาก 1) เป็น `baseline.pt` ในการเทรนครั้งเดียวกัน ใช้ `imgsz` และ `conf_threshold` เดียวกับ `best.pt` |
| **conf_threshold** | เลือก 1 ค่าจาก sweep บน Validation Set ตามหัวข้อ 3 (คาดว่าราว 0.25–0.40) บันทึกใน `train-config.json` ใช้ค่านี้ตลอดทั้งการวัดลับ, loadgen และ serving |

## 2. เหตุผล 3 ข้อ

**เหตุผลที่ 1 — imgsz 1280 และ batch 16 ทำให้เทรนจบไม่เกิน 60 นาทีบน GPU 1 ใบ**

- ภาพ 1920×1080 ขวดเล็กและเบียดกัน เฉลี่ย 27.6 ขวด/ภาพ ใน Training Set; imgsz 640 ย่อเหลือ 1/3 ขวดจะหลอมรวมกัน นับขาดรอบเส้น T=10 · 20 · N=1–3; 1280 ย่อเหลือประมาณ 2/3 ยังแยกขวดได้
- batch 16 ที่ 1280 ใช้ VRAM ประมาณ 10–14 GB ด้วย AMP บน 24 GB ไม่เสี่ยง OOM
- เวลาต่อ epoch (1,547 ภาพ ≈ 97 iteration): RTX 4090 ≈ 45–60 วินาที, RTX 3090 ≈ 80–105 วินาที (แย่สุด) รวม validation 486 ภาพ ≈ 10–15 วินาที
- รวม 24 epoch: 4090 ≈ 24–30 นาที; 3090 ≈ 38–48 นาที ต่ำกว่า 60 นาที เหลือกันชนอย่างน้อย 12 นาที
- ไม่ใช้ 30 epoch เพราะบน 3090 ≈ 48–60 นาที เสี่ยงเกินเพดาน
- ไม่ใช้ `time=` เพราะ spec ให้หยุดตาม epochs และ `time=` ทำให้ LR schedule และ `close_mosaic` เพี้ยน
- `cache=ram` ลดคอขวด decode JPG (cache ≈ 8–10 GB ถ้า RAM ไม่พอใช้ `cache=disk`)
- ถ้า epoch แรกเกิน 120 วินาที ให้ลด `epochs` เป็น 20 (ยัง ≥ 10) ก่อนเริ่มเทรนจริง ห้ามหยุดกลางทาง

**เหตุผลที่ 2 — serve ที่ 1280 ได้ p95 ≤ 1000 ms ที่ภาพ 1920×1080**

- ต่อภาพ (3090/4090, FP16): infer ≈ 12–25 ms, decode + letterbox ≈ 15–30 ms, NMS ≈ 2–5 ms รวม ≈ 40–70 ms
- งบ 1,000 ms มีกันชนเกิน 10 เท่า รองรับ micro-batch (`max_wait` 10–20 ms, `max_batch` 8) และคิวภายใต้โหลด
- imgsz 1536 ขึ้นไปทำให้เทรนเกินงบ 60 นาที จึงไม่เลือก
- failover: 8 instance หลัง NGINX ถ้าเหลือ 4 ยังรับโหลดได้ p95 ไม่ชน 1,000 ms
- ตรวจ: loadgen ภาพ 1920×1080 ไม่ย่อก่อนส่ง p95 ของ `latency_ms` ≤ 1,000 และ error rate < 1% ถ้าเกินให้ลด `max_wait` หรือเพิ่ม worker ไม่ลด imgsz

**เหตุผลที่ 3 — conf_threshold เลือกจากเมตริกจริงของโจทย์บน Validation Set เพื่อให้ status_agreement ≥ 80.0**

- `status_agreement` วัดจากจำนวนต่อคลาส (R1–R4 + G7) ไม่ใช้ IoU จึงเลือก conf ด้วย status_agreement ไม่ใช่ mAP/F1
- เส้นไว: T=10 · T=20 · N=1–3 · T=45; conf สูงไปนับขาด (T=20 ตกเป็น WARN) ต่ำไปนับเกิน (T>45 เป็น INVALID, N=0 กลายเป็น N=1)
- Validation มีตู้ใกล้หมดมากกว่า Training จึงไม่ใช้ค่ามาตรฐาน 0.25 ตรง ๆ
- เกณฑ์: status_agreement ของ `best.pt` บน Validation ต้อง ≥ 80.0 และสูงกว่า `baseline.pt` อย่างน้อย 5.0; ถ้า Validation < 85 เป็นสัญญาณเตือนว่าชุดลับอาจพลาด

## 3. วิธีเลือก conf_threshold (ทำซ้ำได้)

1. ใช้ `best.pt` กับ Validation Set 486 ภาพทั้งหมด ห้ามแตะ Test Set (216 ภาพ) และชุดลับ
2. ทำนายครั้งเดียว `conf=0.001`, `iou=0.7`, `imgsz=1280`, `max_det=300` เก็บกรอบดิบ
3. กวาด conf 0.10–0.70 ทีละ 0.01 กรองกรอบแล้วนับต่อคลาส คำนวณสถานะด้วยกฎ R1–R4 + G7 เดียวกับสคริปต์วัดลับ
4. เลือกตามลำดับ: (ก) status_agreement สูงสุด (ข) เสมอ → wape_total ต่ำสุด (ค) ยังเสมอ → ค่ากลางของ plateau ที่อยู่ภายใน 0.5 จุดจากค่าสูงสุด
5. ตรวจความเสถียร ±0.05 รอบจุดที่เลือกต้องไม่ลดเกิน 2.0 จุด ถ้าลดให้เลื่อนไปกลางช่วงราบ
6. บันทึก `imgsz`, `epochs`, `batch`, `conf_threshold` ลง `train-config.json` และตาราง sweep ลง `COMPARE.md`
7. ใช้ค่าเดียวนี้กับ baseline.pt, best.pt, สคริปต์วัดลับ, loadgen และ serving (`CONF_THRESHOLD`) ห้ามปรับหลังเห็นชุดลับ

ข้อควรระวัง: Validation ใช้เลือก checkpoint ด้วย ผลจึงสูงกว่าชุดลับเล็กน้อย จึงเผื่อกันชนไว้

## 4. เกณฑ์ผ่าน

| รายการ | เกณฑ์ | ตรวจจาก |
|---|---|---|
| imgsz / epochs / batch | 1280 / 24 / 16 | `train-config.json` |
| epochs | ≥ 10 และหยุดตาม epochs (ไม่มี `time=`) | `train-config.json`, ล็อกเทรน |
| เวลาเทรน | ≤ 60 นาที บน GPU 1 ใบ | `train-time.json`, log |
| baseline | `baseline.pt` จาก epoch 3 ของการเทรนเดียวกัน | `epoch3.pt` |
| p95 | ≤ 1,000 ms ที่ 1920×1080 ไม่ย่อ และ error < 1% | ผล loadgen |
| status_agreement | ≥ 80.0 (ชุดลับ) และดีกว่า baseline ≥ 5.0 | ผลวัด / `COMPARE.md` |

## 5. แผนสำรอง (ก่อน/ระหว่างเทรนเท่านั้น ห้ามเปลี่ยนหลังเห็นผลชุดลับ)

- เทรนล่วงหน้า 1 epoch ที่ 1280/16 วัดเวลาและ VRAM ถ้า epoch > 120 วินาที ลด epochs เป็น 20
- ถ้า OOM ลด batch เป็น 8 คง imgsz แล้วคิดเวลาใหม่
- ถ้า status_agreement บน Validation < 80.0 ตรวจว่าผิดที่เส้นไหน (T=10 · T=20 · N=1–3 · T=45) แล้วปรับ conf ตามหัวข้อ 3 ไม่ใช้ Test Set
- ถ้า p95 เกิน 1,000 ms ปรับที่ serving ก่อน (ลด max_wait, FP16, เพิ่ม worker, decode บน GPU) ไม่ลด imgsz
