# ai/eval

การวัดชุดลับ (C2) อยู่ใน `ai/loadgen/loadgen.py` คำสั่งย่อย `eval` (ใช้ฟังก์ชัน ORDER · อ่าน manifest · ยิงผ่าน NGINX ชุดเดียวกับ loadgen):

```bash
echo eval > ~/hw/PHASE
python3 ai/loadgen/loadgen.py eval --model baseline
python3 ai/loadgen/loadgen.py eval --model trained
```
