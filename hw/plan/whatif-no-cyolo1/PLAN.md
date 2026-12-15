# PLAN · cwn-a-coolercheck

**โจทย์:** สร้างระบบ CoolerCheck (ข้อ 10 · แทร็ก A · ป้ายเครื่อง hw-3a-omhr9x · nonce omhr9xwcstrx · SEED 4201905768) ให้ครบตามเอกสาร /workspace/cwn-a/hw/docs/ (USER-STORIES · REQUIREMENTS · DESIGN · TEST-DATA · BUGS-SECRET) และโจทย์ /workspace/cwn-a/spec/10_coolercheck.md + /workspace/cwn-a/spec/README.md: เว็บ Next.js + PostgreSQL (Outbox + Dispatcher) พอร์ต 3430 โหมดจำลองผ่าน NGINX least_conn + mock-ai-0/1 และชุด AI ที่รันบนเครื่องเช่า 2 GPU: เทรน YOLO11s 3 คลาส (cola · fanta · sprite) บน GPU 1 ใบไม่เกิน 60 นาที พร้อม baseline.pt จบ epoch 3, Serving FastAPI micro-batching พอร์ต 8101-8104 / 8201-8204 หลัง NGINX :8080 แบบ c1/c2/c3, สคริปต์วัดชุดลับ · loadgen · failover และ Live Training Dashboard · โค้ดอ้างอิงที่ใช้ต่อยอดได้: /workspace/cwn-a/ref/sitesafe/app (ระบบ YOLO11s + Next.js + Outbox + NGINX + 8x FastAPI ที่ใกล้เคียงที่สุด) · /workspace/cwn-a/ref/lab1_yolo · /workspace/cwn-a/ref/lab6_microbatch_lb · ห้ามใส่ค่า API key หรือ token จริงในไฟล์ใด

วางแผนเมื่อ 15/12/2026 12:25 · MAX_AGENTS 6 · บัญชี yolo1, yolo2 · ตัวปรับเวลา k {"yolo": 0.7979, "*": 0.7979}

> แผนนี้ยังไม่ได้รันจริง — KC-QUEST เลือกบัญชีจากโควตา แล้วจำลองเวลาตาม dependency

## 1) โควตาของแต่ละบัญชี

| บัญชี | แพลน | ใช้ไป 5 ชม. | ใช้ไปสัปดาห์ | headroom | รีเซ็ต/หมดอายุ (ชม.) | U | slot | ที่มา |
|---|---|---|---|---|---|---|---|---|
| yolo1 | default | 4% | 4% | **96%** | 92.6 | 0.206 | 3 | team.py quota |
| yolo2 | default | 85% | 0% | **15%** | 168.0 | 0.125 | 1 | สมมติ (--accounts) |


## 2) DAG + สกิล + บัญชี

![DAG](dag.png)

**สายวิกฤต:** B01 → B03 → B07 → B08 → B13 · ยาว 9.6M tok

## 3) ตารางแจกงาน (เหตุผล KC-QUEST ทุกบล็อก)

| บล็อก | สกิล | ชื่อ | ขนาด · c | รอ | rank | บัญชี (บทบาท) | เริ่ม–จบ (นาที) | เหตุผล KC-QUEST |
|---|---|---|---|---|---|---|---|---|
| **B01** | 🧠 yolo | โครงโปรเจกต์ Docker Compose · .env.example · Next.js scaffold | S · 0.6 | – | 9.6 | yolo1 (ทำ) | 0.0–4.0 | ทำ: yolo1 37.4 (U=0.206 F=0.002 S=0.944 S=1.0 L=0.0) · 0.60M ≈ 5ชม. 1.56% / สัปดาห์ 0.2% · อันดับ 2 yolo2 22.1 |
| **B03** | 🧠 yolo | PostgreSQL schema · migration · seed บัญชีทดสอบ | M · 1.5 | B01 | 9 | yolo1 (ทำ) | 4.0–14.0 | ทำ: yolo1 36.0 (U=0.206 F=0.005 S=0.905 S=0.938 L=0.0) · 1.50M ≈ 5ชม. 3.9% / สัปดาห์ 0.49% · อันดับ 2 yolo2 20.8 |
| B09 | 🧠 yolo | ไปป์ไลน์ข้อมูล · เทรน YOLO11s · baseline epoch 3 · วัด Validation | L · 3 | B01 | 6 | yolo1 (ทำ) | 4.0–23.9 | ทำ: yolo1 26.9 (U=0.206 F=0.01 S=0.827 S=0.625 L=0.333) · 3.00M ≈ 5ชม. 7.8% / สัปดาห์ 0.98% · อันดับ 2 yolo2 15.7 |
| B10 | 🧠 yolo | GPU Serving: FastAPI micro-batching 8 พอร์ต · NGINX c1/c2/c3 · start.sh | M · 1.5 | B01 | 4.5 | yolo1 (ทำ) | 4.0–14.0 | ทำ: yolo1 20.5 (U=0.206 F=0.005 S=0.788 S=0.469 L=0.667) · 1.50M ≈ 5ชม. 3.9% / สัปดาห์ 0.49% · อันดับ 2 yolo2 13.8 |
| B11 | 🧠 yolo | สคริปต์วัดชุดลับ · loadgen c1/c2/c3 · failover · สรุปผล | M · 1.5 | B10 | 3 | yolo1 (ทำ) | 14.0–23.9 | ทำ: yolo1 20.9 (U=0.206 F=0.005 S=0.749 S=0.312 L=0.333) · 1.50M ≈ 5ชม. 3.9% / สัปดาห์ 0.49% · อันดับ 2 yolo2 11.4 |
| B12 | 🧠 yolo | Live Training Dashboard 1280x720 และสคริปต์จับภาพทุก 20 วินาที | M · 1.5 | B09 | 3 | yolo1 (ทำ) | 23.9–33.9 | ทำ: yolo1 23.7 (U=0.206 F=0.005 S=0.71 S=0.312 L=0.0) · 1.50M ≈ 5ชม. 3.9% / สัปดาห์ 0.49% · อันดับ 2 yolo2 11.4 |
| B04 | 🔍 review | กติกา R1-R4 · G1-G12 · BUG_MODE=1 · unit test ค่าขอบ | M · 1.5 | B01 | 9 | ❌ | unassigned | ไม่มีบัญชีชุดไหนปิดบล็อกนี้ได้ (แบ่งให้เล็กลง / เพิ่มบัญชี / ลด n) |
| **B07** | 🧠 yolo | Next.js API routes: auth · submit · results · override · report · telemetry · test API | L · 3 | B03, B04 | 7.5 | ❌ | blocked | รอบล็อกที่ไม่มีบัญชีรับ |
| B05 | ⚙️ cyolo | mock-ai-0/1 และ NGINX โหมดจำลอง | S · 0.6 | B01 | 5.1 | ❌ | unassigned | ไม่มีบัญชีชุดไหนปิดบล็อกนี้ได้ (แบ่งให้เล็กลง / เพิ่มบัญชี / ลด n) |
| B06 | 🧠 yolo | Outbox Dispatcher: G4 4:1 · G5 ลองซ้ำ 3 ครั้ง · upstream_stats | L · 3 | B03, B04, B05 | 4.5 | ❌ | blocked | รอบล็อกที่ไม่มีบัญชีรับ |
| **B08** | 🧠 yolo | หน้าเว็บทุกหน้า พร้อม data-testid และ build-stamp | L · 3 | B07 | 4.5 | ❌ | blocked | รอบล็อกที่ไม่มีบัญชีรับ |
| B02 | ⚖️ debate | ตัดสินค่าเทรนและ serve: imgsz · epochs · batch · วิธีเลือก conf_threshold | S · 0.6 | – | 2.1 | ❌ | unassigned | ไม่มีบัญชีชุดไหนปิดบล็อกนี้ได้ (แบ่งให้เล็กลง / เพิ่มบัญชี / ลด n) |
| **B13** | 🧠 yolo | รวมระบบ · รันโหมดจำลองด้วย docker compose · smoke test | M · 1.5 | B02, B06, B08, B11, B12 | 1.5 | ❌ | blocked | รอบล็อกที่ไม่มีบัญชีรับ |

## 4) Gantt แผน

![Gantt](gantt-plan.png)

## 5) รอบแจกงาน

| นาทีที่ | บล็อกที่เริ่ม |
|---|---|
| 0 | B01→yolo1 |
| 4 | B03→yolo1, B09→yolo1, B10→yolo1 |
| 14 | B11→yolo1 |
| 23.9 | B12→yolo1 |

## 6) สรุป

- บล็อก 13 · แจกได้ 6 · agent พร้อมกันสูงสุด 3/6
- เวลาประมาณ 33.9 นาที (แท่ง Gantt) · ไฟล์ผลของทีม: `/workspace/plans/cwn-a-whatif-nocyolo/app/`
- ⚠ บล็อกที่ไม่มีบัญชีรับ: B02, B04, B05, B06, B07, B08, B13 → แบ่งให้เล็กลง / เพิ่มบัญชี / ลด n

ต่อไป: `dagplan.py export cwn-a-whatif-nocyolo` → `dagplan.py run cwn-a-whatif-nocyolo` → `dagplan.py report cwn-a-whatif-nocyolo`
