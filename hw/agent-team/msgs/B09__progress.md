# B09 progress
- 12:4x อ่าน spec (10_coolercheck §2-3,6 · README ระยะ M · รูปแบบไฟล์ผล) + ref lab1_yolo เสร็จ
- แผน: ai/train/common.py (กติกา R1-R4/G7 · ตัวชี้วัด · ค่าคงที่) · prepare_data.py · train.py · eval_val.py · requirements.txt · README.md
- กำลังติดตั้ง venv CPU (ultralytics) ใน app/.tmp-b09 เพื่อซ้อม (จะลบเมื่อเสร็จ)
- 12:40 เสร็จ: common.py · prepare_data.py · train.py · eval_val.py · requirements.txt · README.md ใน ai/train/
- ซ้อม CPU กับ dataset จำลอง (ลำดับคลาสสลับ + มี test/): prepare → train 4 epoch (baseline.pt หลัง epoch 3) → conf auto → eval_val ผ่าน · resume หลัง kill -9 ผ่าน · seed ให้ผลซ้ำได้ · ลบ .tmp-b09 แล้ว
- ยังไม่ได้ทดสอบ: ดาวน์โหลด Roboflow จริง (ไม่มี ROBOFLOW_API_KEY) · GPU จริง
