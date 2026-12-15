# REPORT · cwn-a-coolercheck

**run:** `cwn-a-coolercheck-20261215-122659` · `/workspace/.agent-team/cwn-a-coolercheck-20261215-122659` · โจทย์: สร้างระบบ CoolerCheck (ข้อ 10 · แทร็ก A · ป้ายเครื่อง hw-3a-omhr9x · nonce omhr9xwcstrx · SEED 4201905768) ให้ครบตามเอกสาร /workspace/cwn-a/hw/docs/ (USER-STORIES · REQUIREMENTS · DESIGN · TEST-DATA · BUGS-SECRET) และโจทย์ /workspace/cwn-a/spec/10_coolercheck.md + /workspace/cwn-a/spec/README.md: เว็บ Next.js + PostgreSQL (Outbox + Dispatcher) พอร์ต 3430 โหมดจำลองผ่าน NGINX least_conn + mock-ai-0/1 และชุด AI ที่รันบนเครื่องเช่า 2 GPU: เทรน YOLO11s 3 คลาส (cola · fanta · sprite) บน GPU 1 ใบไม่เกิน 60 นาที พร้อม baseline.pt จบ epoch 3, Serving FastAPI micro-batching พอร์ต 8101-8104 / 8201-8204 หลัง NGINX :8080 แบบ c1/c2/c3, สคริปต์วัดชุดลับ · loadgen · failover และ Live Training Dashboard · โค้ดอ้างอิงที่ใช้ต่อยอดได้: /workspace/cwn-a/ref/sitesafe/app (ระบบ YOLO11s + Next.js + Outbox + NGINX + 8x FastAPI ที่ใกล้เคียงที่สุด) · /workspace/cwn-a/ref/lab1_yolo · /workspace/cwn-a/ref/lab6_microbatch_lb · ห้ามใส่ค่า API key หรือ token จริงในไฟล์ใด

## ตารางบล็อก (แผน vs จริง)

| บล็อก | สกิล | บัญชีแผน | บัญชีจริง | นาทีแผน | นาทีจริง | tokens (ไม่รวม cache read) | ครั้ง | สถานะ | ไฟล์ผล |
|---|---|---|---|---|---|---|---|---|---|
| **B01** | 🧠 yolo | yolo1(ทำ) | yolo1(ทำ) | 3.99 | 0.53 | 33,773 | 1 | ok | ✅ docker-compose.yml |
| B02 | ⚖️ debate | yolo1(ตอบ), cyolo1(ตอบ), yolo2(ตัดสิน) | cyolo1(ตอบ), yolo2(ตอบ), yolo1(ตัดสิน) | 7.18 | 1.95 | 65,493 | 3 | ok | ✅ ai/train/DECISION.md |
| **B03** | 🧠 yolo | yolo1(ทำ) | yolo1(ทำ) | 9.97 | 0.90 | 52,169 | 1 | ok | ✅ web/db/schema.sql |
| B04 | 🔍 review | yolo1(ทำ), cyolo1(ตรวจ) | yolo2(ทำ), cyolo1(ตรวจ) | 14.46 | 2.12 | 84,286 | 2 | ok | ✅ web/lib/rules.ts |
| B05 | ⚙️ cyolo | cyolo1(ทำ) | cyolo1(ทำ) | 5.98 | 0.77 | 15,013 | 1 | ok | ✅ mock-ai/server.js |
| B06 | 🧠 yolo | yolo1(ทำ) | yolo2(ทำ) | 19.95 | 4.22 | 100,059 | 1 | ok | ✅ web/dispatcher/index.ts |
| **B07** | 🧠 yolo | yolo1(ทำ) | yolo1(ทำ) | 19.95 | 5.67 | 149,483 | 1 | ok | ✅ web/app/api/submit/route.ts |
| **B08** | 🧠 yolo | yolo1(ทำ) | yolo2(ทำ) | 19.95 | 5.78 | 135,964 | 1 | ok | ✅ web/app/results/page.tsx |
| B09 | 🧠 yolo | yolo1(ทำ) | yolo1(ทำ) | 19.95 | 12.20 | 202,473 | 1 | ok | ✅ ai/train/train.py |
| B10 | 🧠 yolo | yolo2(ทำ) | yolo1(ทำ) | 9.97 | 6.45 | 137,961 | 1 | ok | ✅ ai/serve/server.py |
| B11 | 🧠 yolo | yolo1(ทำ) | yolo2(ทำ) | 9.97 | 7.40 | 143,232 | 1 | ok | ✅ ai/loadgen/loadgen.py |
| B12 | 🧠 yolo | yolo1(ทำ) | yolo1(ทำ) | 9.97 | 0.95 | 42,988 | 1 | ok | ✅ dashboard/server.py |
| **B13** | 🧠 yolo | yolo1(ทำ) | yolo1(ทำ) | 9.97 | 12.40 | 182,159 | 1 | ok | ✅ TEST.md |

- tokens รวมของบล็อก **1,345,053** = ผลรวมจาก ledger ของ run (16 การเรียก) **1,345,053** ✅ ตรงกัน
- การเรียกที่ไม่ใช่บล็อก (ตรวจความพร้อม ฯลฯ): 0 ครั้ง · 0 tokens (ไม่นับในตาราง)
- เวลารวม: แผน 68.3 นาที · จริง 26.8 นาที
- บล็อกเสร็จ 13/13

## ภาพ

![Gantt จริง](gantt-actual.png)

![แผน vs จริง](compare.png)

## ความต่างระหว่างแผนกับของจริง

- B04: แผน yolo1(ทำ), cyolo1(ตรวจ) → จริง yolo2(ทำ), cyolo1(ตรวจ)
- B06: แผน yolo1(ทำ) → จริง yolo2(ทำ)
- B08: แผน yolo1(ทำ) → จริง yolo2(ทำ)
- B10: แผน yolo2(ทำ) → จริง yolo1(ทำ)
- B11: แผน yolo1(ทำ) → จริง yolo2(ทำ)
- (export ส่งเป็นฝั่ง yolo/cyolo ไม่ผูกบัญชี เพื่อให้ failover ของ agent-team ทำงาน → agent-team เลือกบัญชีในฝั่งเองตามโหลด/โควตา ดู references/run.md)

## ตัวปรับเวลา k (calib.json)

`/workspace/plans/calib.json`: {"yolo": 0.3373, "debate": 0.2167, "review": 0.1168, "cyolo": 0.1022}

k = นาทีจริง ÷ นาทีแผน (ก่อนคูณ k) แยกตามสกิล · `plan` ครั้งถัดไปคูณเวลาแต่ละบล็อกด้วย k ของสกิลนั้น
