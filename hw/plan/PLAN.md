# PLAN · cwn-a-coolercheck

**โจทย์:** สร้างระบบ CoolerCheck (ข้อ 10 · แทร็ก A · ป้ายเครื่อง hw-3a-omhr9x · nonce omhr9xwcstrx · SEED 4201905768) ให้ครบตามเอกสาร /workspace/cwn-a/hw/docs/ (USER-STORIES · REQUIREMENTS · DESIGN · TEST-DATA · BUGS-SECRET) และโจทย์ /workspace/cwn-a/spec/10_coolercheck.md + /workspace/cwn-a/spec/README.md: เว็บ Next.js + PostgreSQL (Outbox + Dispatcher) พอร์ต 3430 โหมดจำลองผ่าน NGINX least_conn + mock-ai-0/1 และชุด AI ที่รันบนเครื่องเช่า 2 GPU: เทรน YOLO11s 3 คลาส (cola · fanta · sprite) บน GPU 1 ใบไม่เกิน 60 นาที พร้อม baseline.pt จบ epoch 3, Serving FastAPI micro-batching พอร์ต 8101-8104 / 8201-8204 หลัง NGINX :8080 แบบ c1/c2/c3, สคริปต์วัดชุดลับ · loadgen · failover และ Live Training Dashboard · โค้ดอ้างอิงที่ใช้ต่อยอดได้: /workspace/cwn-a/ref/sitesafe/app (ระบบ YOLO11s + Next.js + Outbox + NGINX + 8x FastAPI ที่ใกล้เคียงที่สุด) · /workspace/cwn-a/ref/lab1_yolo · /workspace/cwn-a/ref/lab6_microbatch_lb · ห้ามใส่ค่า API key หรือ token จริงในไฟล์ใด

วางแผนเมื่อ 15/12/2026 12:26 · MAX_AGENTS 6 · บัญชี cyolo1, yolo1, yolo2 · ตัวปรับเวลา k {"yolo": 0.7979, "*": 0.7979}

> แผนนี้ยังไม่ได้รันจริง — KC-QUEST เลือกบัญชีจากโควตา แล้วจำลองเวลาตาม dependency

## 1) โควตาของแต่ละบัญชี

| บัญชี | แพลน | ใช้ไป 5 ชม. | ใช้ไปสัปดาห์ | headroom | รีเซ็ต/หมดอายุ (ชม.) | U | slot | ที่มา |
|---|---|---|---|---|---|---|---|---|
| cyolo1 | default | 0% | 0% | **100%** | 168.0 | 0.125 | 3 | team.py quota |
| yolo1 | default | 4% | 4% | **96%** | 92.6 | 0.206 | 3 | team.py quota |
| yolo2 | default | 85% | 0% | **15%** | 168.0 | 0.125 | 1 | สมมติ (--accounts) |


## 2) DAG + สกิล + บัญชี

![DAG](dag.png)

**สายวิกฤต:** B01 → B03 → B07 → B08 → B13 · ยาว 9.6M tok

## 3) ตารางแจกงาน (เหตุผล KC-QUEST ทุกบล็อก)

| บล็อก | สกิล | ชื่อ | ขนาด · c | รอ | rank | บัญชี (บทบาท) | เริ่ม–จบ (นาที) | เหตุผล KC-QUEST |
|---|---|---|---|---|---|---|---|---|
| **B01** | 🧠 yolo | โครงโปรเจกต์ Docker Compose · .env.example · Next.js scaffold | S · 0.6 | – | 9.6 | yolo1 (ทำ) | 0.0–4.0 | ทำ: yolo1 33.9 (U=0.206 F=0.002 S=0.929 S=1.0 L=0.333) · 0.60M ≈ 5ชม. 1.56% / สัปดาห์ 0.2% |
| B02 | ⚖️ debate | ตัดสินค่าเทรนและ serve: imgsz · epochs · batch · วิธีเลือก conf_threshold | S · 0.6 | – | 2.1 | yolo1 (ตอบ), cyolo1 (ตอบ), yolo2 (ตัดสิน) | 0.0–7.2 | ตอบ: yolo1 25.7 (U=0.206 F=0.002 S=0.944 S=0.219 L=0.0) · 0.60M ≈ 5ชม. 1.56% / สัปดาห์ 0.2% · อันดับ 2 yolo2 10.3 <br> ตอบ: cyolo1 22.1 (U=0.125 F=0.002 S=0.984 S=0.153 L=0.0) · 0.60M ≈ 5ชม. 1.56% / สัปดาห์ 0.2% <br> ตัดสิน: yolo2 10.5 (U=0.125 F=0.001 S=0.145 S=0.219 L=0.0) · 0.18M ≈ 5ชม. 0.47% / สัปดาห์ 0.06% |
| **B03** | 🧠 yolo | PostgreSQL schema · migration · seed บัญชีทดสอบ | M · 1.5 | B01 | 9 | yolo1 (ทำ) | 4.0–14.0 | ทำ: yolo1 32.4 (U=0.206 F=0.005 S=0.89 S=0.938 L=0.333) · 1.50M ≈ 5ชม. 3.9% / สัปดาห์ 0.49% |
| B04 | 🔍 review | กติกา R1-R4 · G1-G12 · BUG_MODE=1 · unit test ค่าขอบ | M · 1.5 | B01 | 9 | yolo1 (ทำ), cyolo1 (ตรวจ) | 4.0–18.5 | ทำ: yolo1 28.5 (U=0.206 F=0.005 S=0.851 S=0.938 L=0.667) · 1.50M ≈ 5ชม. 3.9% / สัปดาห์ 0.49% <br> ตรวจ: cyolo1 26.1 (U=0.125 F=0.001 S=0.973 S=0.657 L=0.333) · 0.45M ≈ 5ชม. 1.17% / สัปดาห์ 0.15% |
| B09 | 🧠 yolo | ไปป์ไลน์ข้อมูล · เทรน YOLO11s · baseline epoch 3 · วัด Validation | L · 3 | B01 | 6 | yolo1 (ทำ) | 7.2–27.1 | ทำ: yolo1 22.7 (U=0.206 F=0.01 S=0.773 S=0.625 L=0.667) · 3.00M ≈ 5ชม. 7.8% / สัปดาห์ 0.98% · อันดับ 2 yolo2 15.6 |
| B05 | ⚙️ cyolo | mock-ai-0/1 และ NGINX โหมดจำลอง | S · 0.6 | B01 | 5.1 | cyolo1 (ทำ) | 7.2–13.2 | ทำ: cyolo1 21.6 (U=0.125 F=0.002 S=0.957 S=0.372 L=0.333) · 0.60M ≈ 5ชม. 1.56% / สัปดาห์ 0.2% |
| B10 | 🧠 yolo | GPU Serving: FastAPI micro-batching 8 พอร์ต · NGINX c1/c2/c3 · start.sh | M · 1.5 | B01 | 4.5 | yolo2 (ทำ) | 7.2–17.2 | ทำ: yolo2 13.7 (U=0.125 F=0.005 S=0.106 S=0.469 L=0.0) · 1.50M ≈ 5ชม. 3.9% / สัปดาห์ 0.49% |
| B11 | 🧠 yolo | สคริปต์วัดชุดลับ · loadgen c1/c2/c3 · failover · สรุปผล | M · 1.5 | B10 | 3 | yolo1 (ทำ) | 17.2–27.1 | ทำ: yolo1 17.4 (U=0.206 F=0.005 S=0.734 S=0.312 L=0.667) · 1.50M ≈ 5ชม. 3.9% / สัปดาห์ 0.49% · อันดับ 2 yolo2 10.8 |
| **B07** | 🧠 yolo | Next.js API routes: auth · submit · results · override · report · telemetry · test API | L · 3 | B03, B04 | 7.5 | yolo1 (ทำ) | 18.5–38.4 | ทำ: yolo1 23.3 (U=0.206 F=0.01 S=0.656 S=0.781 L=0.667) · 3.00M ≈ 5ชม. 7.8% / สัปดาห์ 0.98% |
| B06 | 🧠 yolo | Outbox Dispatcher: G4 4:1 · G5 ลองซ้ำ 3 ครั้ง · upstream_stats | L · 3 | B03, B04, B05 | 4.5 | yolo1 (ทำ) | 27.1–47.1 | ทำ: yolo1 20.8 (U=0.206 F=0.011 S=0.578 S=0.469 L=0.333) · 3.00M ≈ 5ชม. 7.8% / สัปดาห์ 0.98% |
| B12 | 🧠 yolo | Live Training Dashboard 1280x720 และสคริปต์จับภาพทุก 20 วินาที | M · 1.5 | B09 | 3 | yolo1 (ทำ) | 27.1–37.1 | ทำ: yolo1 14.4 (U=0.206 F=0.005 S=0.539 S=0.312 L=0.667) · 1.50M ≈ 5ชม. 3.9% / สัปดาห์ 0.49% · อันดับ 2 yolo2 10.8 |
| **B08** | 🧠 yolo | หน้าเว็บทุกหน้า พร้อม data-testid และ build-stamp | L · 3 | B07 | 4.5 | yolo1 (ทำ) | 38.4–58.3 | ทำ: yolo1 19.1 (U=0.206 F=0.011 S=0.461 S=0.469 L=0.333) · 3.00M ≈ 5ชม. 7.8% / สัปดาห์ 0.98% |
| **B13** | 🧠 yolo | รวมระบบ · รันโหมดจำลองด้วย docker compose · smoke test | M · 1.5 | B02, B06, B08, B11, B12 | 1.5 | yolo1 (ทำ) | 58.3–68.3 | ทำ: yolo1 17.0 (U=0.206 F=0.005 S=0.422 S=0.156 L=0.0) · 1.50M ≈ 5ชม. 3.9% / สัปดาห์ 0.49% · อันดับ 2 yolo2 8.4 |

## 4) Gantt แผน

![Gantt](gantt-plan.png)

## 5) รอบแจกงาน

| นาทีที่ | บล็อกที่เริ่ม |
|---|---|
| 0 | B02→yolo1+cyolo1+yolo2, B01→yolo1 |
| 4 | B03→yolo1, B04→yolo1+cyolo1 |
| 7.2 | B05→cyolo1, B09→yolo1, B10→yolo2 |
| 17.2 | B11→yolo1 |
| 18.5 | B07→yolo1 |
| 27.1 | B06→yolo1, B12→yolo1 |
| 38.4 | B08→yolo1 |
| 58.3 | B13→yolo1 |

## 6) สรุป

- บล็อก 13 · แจกได้ 13 · agent พร้อมกันสูงสุด 6/6
- เวลาประมาณ 68.3 นาที (แท่ง Gantt) · ไฟล์ผลของทีม: `/workspace/plans/cwn-a-coolercheck/app/`

ต่อไป: `dagplan.py export cwn-a-coolercheck` → `dagplan.py run cwn-a-coolercheck` → `dagplan.py report cwn-a-coolercheck`

---

## 7) หมายเหตุการเลือกบัญชี

- รันแผนครั้งแรกด้วยโควตาจริงทั้ง 3 บัญชี KC-QUEST แจกเกือบทุกบล็อกให้ `yolo2` เพราะโควตาสัปดาห์ของ `yolo2` ใช้ไป 51% และจะรีเซ็ตใน 39.6 ชั่วโมง (ค่า U สูงกว่า)
- แต่ `yolo2` เป็นแพลน Claude Pro ที่โควตาเล็กกว่า `yolo1` (Claude Max) มาก จึงรันแผนใหม่ด้วย `--accounts yolo1,yolo2:15,cyolo1` ให้ `yolo2` เหลือ 15% (ค่าสมมติ) เพื่อให้ `yolo1` เป็นตัวหลัก
- `cyolo1` เป็น Codex แพลนฟรี ได้เฉพาะบทบาทที่เกณฑ์บังคับให้ต้องเป็น CLI คนละค่าย: ฝั่ง Codex ของ `debate` (B02) · ผู้ตรวจของ `review` (B04) · บล็อก `cyolo` 1 บล็อกขนาด S (B05)
- ตอนรันจริงจำกัดโทเค็นด้วย `--worker-token-budget cyolo1=600000,yolo2=1500000` เกินงบแล้ว agent-team หยุดแจกงานใหม่ให้บัญชีนั้น

## 8) บล็อกที่เสี่ยงที่สุดพร้อมเหตุผล

**B04 · กติกา R1-R4 · G1-G12 · BUG_MODE (`review` · yolo1 ทำ · cyolo1 ตรวจ)**

1. **อยู่บนแกนของเว็บทั้งหมด:** B06 (Dispatcher) และ B07 (API) รอ B04 แล้ว B08 (หน้าเว็บ) และ B13 (รวมระบบ) รอต่ออีกทอด ถ้า B04 ล้ม บล็อกฝั่งเว็บอีก 4 บล็อกเป็น `blocked` ทันที เพราะ agent-team ไม่ retry
2. **ผู้ตรวจเป็นบัญชีฟรีบัญชีเดียวของฝั่ง Codex:** ถ้า `cyolo1` ติด limit ระหว่างวนตรวจ ไม่มีบัญชี Codex อื่นรับต่อ
3. **ผิดแล้วเสียคะแนนมากที่สุด:** กติกาในไฟล์นี้ตัดสินสถานะทุกรายการที่ชุดทดสอบของผู้สอน (หมวด V · 22 คะแนน) ตรวจ และค่าขอบผิด 1 จุดทำให้ Test Case หลายข้อตก · BUG_MODE=1 ต้องฝังบั๊กครบ 3 ข้อแต่ห้ามมีคำใบ้

**ทางลด:** B04 เริ่มที่นาทีที่ 4 จึงรู้ผลเร็ว · ตรวจ `team.py check` ก่อนรัน · ถ้าล้มให้รันต่อด้วย `team.py run --resume <run_id>` หลังโควตากลับมาหรือหลังล็อกอิน `cyolo2`

**อันดับ 2 · B08 หน้าเว็บ (L · บนสายวิกฤต):** `data-testid` ต้องตรงตัวอักษรกับชุดทดสอบของผู้สอน และเป็นบล็อกใหญ่ที่สุดบนสายวิกฤต ถ้าช้าจะดัน B13 ออกไปทั้งก้อน

## 9) What-if: `cyolo1` โควตาหมดก่อนเริ่ม

รัน `dagplan.py plan cwn-a-whatif-nocyolo --accounts yolo1,yolo2:15` (ตัด `cyolo1` ออก) · ผลเต็มอยู่ใน `whatif-no-cyolo1/PLAN.md` และ `whatif-no-cyolo1/gantt-plan.png`

| ผล | บล็อก |
|---|---|
| ทำได้ (6) | B01 · B03 · B09 · B10 · B11 · B12 |
| แจกไม่ได้ เพราะต้องใช้ Codex (3) | B02 `debate` · B04 `review` · B05 `cyolo` |
| ติดรอ (4) | B06 · B07 · B08 · B13 |

- **ก่อนปรับแผน:** B09 และ B10 รอผลของ B02 (debate) ทำให้กรณีนี้ทำได้แค่ 2 บล็อก (B01 · B03)
- **หลังปรับ:** B09 และ B10 รับค่า imgsz · epochs · conf จาก argument และย้ายการใช้คำตัดสินของ B02 ไปที่ B13 ฝั่ง AI ทั้งหมด (B09-B12) จึงยังเดินต่อได้แม้ไม่มี Codex
- **ถ้าเกิดจริง:** ล็อกอิน `cyolo2` แล้ว `--resume` หรือรอโควตารีเซ็ต · ฝั่ง AI ที่ต้องใช้บนเครื่องเช่าไม่ถูกบล็อก
