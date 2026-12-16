# ai/train · ระยะ M (บนเครื่องที่เช่า · GPU 1 ใบ)

`hw-3a-omhr9x` · nonce `omhr9xwcstrx` · SEED `4201905768` · ผลทั้งหมดเขียนลง `$RESULTS_DIR` (ค่าเริ่มต้น `~/hw/results/train`)

```bash
pip install -r ai/train/requirements.txt          # import cv2 ล้ม → apt-get install -y libgl1 libglib2.0-0
python ai/train/eval_val.py --selftest            # ตรวจสูตร §6 กับตัวอย่างในโจทย์ (ไม่ต้องมี GPU)

echo setup > ~/hw/PHASE
export ROBOFLOW_API_KEY=...                       # จาก env เท่านั้น ห้ามเขียนลงไฟล์
python ai/train/prepare_data.py                   # data.yaml · split.json · DATA-CARD.md

echo train > ~/hw/PHASE
python ai/train/train.py --device 0                # defaults = DECISION.md: imgsz 1280 · epochs 24 · batch 16 · conf auto
#   ล้มกลางทาง → python ai/train/train.py --resume   (ล็อกต่อเนื่อง · เวลาเทรนรวมทุกรอบ)

echo eval > ~/hw/PHASE
python ai/train/eval_val.py --device 0            # val_predictions.jsonl · val_metrics.json
```

ค่าเริ่มต้นของ `train.py` คือค่าที่ตัดสินใน `ai/train/DECISION.md` (B02): imgsz 1280 · epochs 24 · batch 16 · ไม่ต้องส่ง argument เพิ่ม

| สคริปต์ | ไฟล์ผล |
|---|---|
| `prepare_data.py` | `data.yaml` (names 0 `coca-cola` · 1 `fanta` · 2 `sprite` · ไม่มี test) · `split.json` · `DATA-CARD.md` |
| `train.py` | `train-log.csv` (1 แถว/optimizer step) · `val-log.csv` (1 แถว/epoch · `val_metric` = mAP50) · `train-config.json` · `curves.png` · `model-card.json` · `weights/best.pt` · `weights/baseline.pt` (+ `conf_sweep.csv` เมื่อ `auto`) |
| `eval_val.py` | `val_predictions.jsonl` (baseline + trained · มี `truth`) · `val_metrics.json` · `conf_sweep.csv` เมื่อ `--select` |

กติกาที่โค้ดบังคับ
- ใช้เฉพาะ Training Set 1,547 + Validation Set 486 · โฟลเดอร์ `test/` ถูกลบทันทีหลังดาวน์โหลดโดยไม่อ่าน · จำนวนไม่ตรง = หยุด
- คลาสแมปตาม **ชื่อ** ไม่ใช่เลข · `answer` ใช้ key `cola` · `fanta` · `sprite`
- seed เดียวกับทุกไลบรารี + `deterministic=True` · จบตาม `--epochs` เท่านั้น (≥ 10 บน GPU · ไม่ใช้ `time=` · ปิด early stop)
- `baseline.pt` = สำเนา `last.pt` ทันทีหลัง Ultralytics เซฟ epoch 3 เสร็จ (callback `on_model_save`) · ตัด optimizer ออก
- `best.pt` = epoch ที่ fitness ของ Ultralytics บน validation สูงสุด
- `conf_threshold` 1 ค่า: `auto` = กวาด 0.10–0.70 ทีละ 0.01 บน validation ด้วยโมเดลที่เทรน เลือก `status_agreement` สูงสุด (เสมอ → `wape_total` ต่ำกว่า) · ใช้ค่าเดียวกันกับ Baseline และ Serving
- predict ใช้ `conf=0.10` · `iou=0.7` · `max_det=300` · `imgsz` จาก `train-config.json` · `conf` ปัด 4 ตำแหน่งก่อนนับ ฝั่ง Serving ควรใช้ค่าเดียวกันเพื่อให้ผล validation ใช้แทนได้

ซ้อมบน CPU (ไม่ใช่ผลส่งจริง): `python ai/train/train.py --device cpu --fraction 0.05 --epochs 3 --imgsz 320 --batch 4 --conf-threshold 0.25`
