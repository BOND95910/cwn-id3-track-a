# PROMPTS · CoolerCheck (ข้อ 10 · แทร็ก A)

พรอมต์ทุกขั้นที่ใช้จริง เรียงตามรหัสขั้นในเกณฑ์คะแนน · คำตอบของ AI อยู่ใน `results/answers/`

## ระยะ A · A1–A4 (USER-STORIES · REQUIREMENTS · DESIGN · TEST-DATA · BUGS-SECRET)

ผู้รัน: Claude Code (Claude Opus 5.5) แบบ sub-agent 1 ตัวต่อข้อ · ผู้ใช้สั่งว่า "ทำข้อ 8 กับ 10 วางแผนมาให้ผมก่อน" แล้วอนุมัติแผน · พรอมต์ที่ส่งให้ sub-agent:

~~~~text
You are the fork writing Phase A (A1–A4) documents for problem 10 CoolerCheck (track A). Execute directly, don't delegate.

Write exactly these 5 files in Thai (same language/style as the instructor example) into C:\src\cwn-track-a\hw\docs\ :
USER-STORIES.md · REQUIREMENTS.md · DESIGN.md · TEST-DATA.md · BUGS-SECRET.md

Sources (read them; you already have the central README and problems/10_coolercheck.md in context):
- Format/depth template: C:\src\Teaching_CWN2026\05_Final_Homework\example\A_sitefleet\docs\*.md (same track A). Match its structure and depth, but every fact must come from CoolerCheck (problems/10_coolercheck.md) and the central README — never carry SiteFleet facts (excavators, its thresholds, its R1–R4) over.
- Interview = problems/10_coolercheck.md section 1.1. Every user story quotes the interview line it comes from.

Grading rows you must satisfy exactly (README "เกณฑ์คะแนน" A1–A4):
- A1: ≥15 stories (aim 18–20), each with Must/Should/Could, user is one of the 3 roles (พนักงานขาย staff1/staff2 · หัวหน้าเขตขาย reviewer1 · เจ้าหน้าที่ไอที admin1).
- A2a: BR has all 16 rules G1–G12 + R1–R4; every rule with a number has 3 boundary points that match the problem/README boundary tables exactly (R1 has two lines T=20 and T=10; R4 two lines T=45 and T=1; G1 30/31/0; G2 5 MiB exact/+1 byte; G3 5/6; G4 3/4/no-normal; G5 2 fails then ok / 3 fails / attempts≤3; G6 P+n 199/200/201 + Retry-After formula max(60, ceil((P+n−200)/8)×60); G8 9/10/11 chars; G10 red <60.0: 59.9/60.0/60.1).
- A2b: NFR ≥6 including SLO p95 latency ≤1,000 ms and error rate <1%, quality target status_agreement ≥80.0 and ≥5.0 points over baseline (epoch-3 checkpoint), plus 30-item batch final within 60 s, /api/health within 600 s, API key, failover.
- A2c: table User Story → Requirement; every Must story maps to ≥1 FR/BR/NFR.
- A3a: DESIGN.md has 4 Mermaid diagrams that GitHub renders: Architecture (flowchart), ER (erDiagram), Sequence (sequenceDiagram), State (stateDiagram-v2 for QUEUED→PROCESSING→OK/WARN/ALERT/INVALID/ERROR + override). Keep Mermaid syntax conservative (no Thai inside erDiagram attribute names; quote labels with special chars).
- A3b: API contract Dispatcher ↔ NGINX for track A (method, path, headers Authorization: Bearer, body, response with raw boxes/conf_threshold/imgsz, X-Upstream, X-Request-Id, errors, 60 s timeout) + Outbox/Dispatcher design that states how G3, G4, G5, G6 are implemented (FOR UPDATE SKIP LOCKED, urgent streak counter, attempts, 429 Retry-After).
- A3c: section "ข้อกำหนดของเว็บเพื่อการตรวจ" with all 5 parts (การเปิดระบบ · บัญชีทดสอบ · ตัวประมวลผลจำลองและ API ทดสอบ · หน้าเว็บและ data-testid · สิ่งที่ชุดทดสอบของผู้สอนตรวจ V1–V17), every data-testid and data-* attribute from the README.
- A4: TEST-DATA.md lists mock filenames for every R1–R4 boundary point (a<cola>_f<fanta>_s<sprite>.jpg) + G-rule test data + the 20 minimum test cases of problem section 9 (TC-R1-1..6, TC-R2-1, TC-R3-1..4, TC-R4-1..6, TC-PRI-1, TC-PRI-2, TC-MOCK-1) + poison/fail2 items. BUGS-SECRET.md: exactly 3 bugs active only when BUG_MODE=1, chosen from R1–R4 and G3–G6, each wrong exactly at a boundary; for each give rule, correct behaviour, buggy behaviour, which boundary file/test exposes it. Pick bugs that the instructor's V-suite will catch (V17 needs ≥3 rules failing).

Placeholders: student tag = `<STUDENT_TAG>` (format hw-<N>a-<nonce6>, filled later). Port 3430, services web/db/nginx/mock-ai-0/mock-ai-1, upstream ports 8101–8104 / 8201–8204.

Self-check before finishing (run it, don't eyeball): a small Python script that counts stories and Must/Should/Could tags, checks each of the 16 rule IDs appears in REQUIREMENTS.md, counts ```mermaid blocks in DESIGN.md (=4, one of each type), and greps every R boundary filename from problems/10_coolercheck.md section 5 appears in TEST-DATA.md. Fix until it passes. Do not commit or create git repos.

Report back (short): files + line counts, story count (Must/Should/Could), NFR count, the 3 chosen bugs, self-check output, and any ambiguity you found in the problem text.
~~~~

## ระยะ B

### B1 · แตกงานเป็นบล็อก (`plan/blocks.json`)

ผู้ใช้สั่ง "เริ่มเลย" ให้ทำระยะ B · Claude Code (Claude Opus 5.5) เขียน `plan/blocks.json` ตามกติกาแตกบล็อกของสกิล `dag-planner` (บล็อกแรก = โครงโปรเจกต์ · บล็อกสุดท้าย = รวม + ทดสอบ `exclusive` · ≥ 4 สกิล · `review` ≥ 1) และข้อกำหนดของผู้ใช้เรื่องบัญชี: `yolo1` (Claude Max) ตัวหลัก · `yolo2` (Claude Pro) ตัวรอง · `cyolo1` (Codex แพลนฟรี) ให้งานน้อยที่สุด

### B2 · DAG · Gantt · What-if

~~~~bash
dagplan.py dag cwn-a-coolercheck --blocks - < blocks.json
dagplan.py plan cwn-a-coolercheck --accounts yolo1,yolo2:15,cyolo1
dagplan.py plan cwn-a-whatif-nocyolo --blocks /workspace/plans/cwn-a-coolercheck/blocks.json --accounts yolo1,yolo2:15
dagplan.py export cwn-a-coolercheck
~~~~

### B3 · พรอมต์ของแต่ละบล็อก ที่ agent-team รันจริง

สร้างโดย `dagplan.py export cwn-a-coolercheck` จาก `plan/blocks.json` · รันด้วย `team.py run graph.json --workers yolo1,yolo2,cyolo1 --worker-token-budget cyolo1=600000,yolo2=1500000`

#### B01

`{"id": "B01", "depends_on": [], "difficulty": 2, "timeout": 900, "account": "yolo"}`

~~~~text
เป้าหมายรวมของโปรเจกต์: สร้างระบบ CoolerCheck (ข้อ 10 · แทร็ก A · ป้ายเครื่อง hw-3a-omhr9x · nonce omhr9xwcstrx · SEED 4201905768) ให้ครบตามเอกสาร /workspace/cwn-a/hw/docs/ (USER-STORIES · REQUIREMENTS · DESIGN · TEST-DATA · BUGS-SECRET) และโจทย์ /workspace/cwn-a/spec/10_coolercheck.md + /workspace/cwn-a/spec/README.md: เว็บ Next.js + PostgreSQL (Outbox + Dispatcher) พอร์ต 3430 โหมดจำลองผ่าน NGINX least_conn + mock-ai-0/1 และชุด AI ที่รันบนเครื่องเช่า 2 GPU: เทรน YOLO11s 3 คลาส (cola · fanta · sprite) บน GPU 1 ใบไม่เกิน 60 นาที พร้อม baseline.pt จบ epoch 3, Serving FastAPI micro-batching พอร์ต 8101-8104 / 8201-8204 หลัง NGINX :8080 แบบ c1/c2/c3, สคริปต์วัดชุดลับ · loadgen · failover และ Live Training Dashboard · โค้ดอ้างอิงที่ใช้ต่อยอดได้: /workspace/cwn-a/ref/sitesafe/app (ระบบ YOLO11s + Next.js + Outbox + NGINX + 8x FastAPI ที่ใกล้เคียงที่สุด) · /workspace/cwn-a/ref/lab1_yolo · /workspace/cwn-a/ref/lab6_microbatch_lb · ห้ามใส่ค่า API key หรือ token จริงในไฟล์ใด
คุณรับผิดชอบบล็อก B01 (1 ใน 13 บล็อก): โครงโปรเจกต์ Docker Compose · .env.example · Next.js scaffold
รายละเอียดงาน: อ่าน DESIGN.md หัวข้อ 1, 7 (ส่วนที่ 1) และ 8 แล้วสร้างโครงตามหัวข้อ 8 ทั้งหมด (โฟลเดอร์ web/ nginx/ mock-ai/ dashboard/ logs/ ai/train ai/serve ai/eval ai/loadgen) · ใช้ /workspace/cwn-a/ref/sitesafe/app/docker-compose.yml และ web/ เป็นต้นแบบ · ต้องเปิดระบบได้ด้วย 3 คำสั่ง cp .env.example .env && docker compose up -d --build && curl http://127.0.0.1:3430/api/health · NGINX mount access log ออกมาที่ logs/nginx_access.log · Next.js 15 + TypeScript + Tailwind
ไฟล์ผลที่ต้องเขียน: /workspace/plans/cwn-a-coolercheck/app/docker-compose.yml (โฟลเดอร์ทำงานร่วมของทีม = /workspace/plans/cwn-a-coolercheck/app)
เกณฑ์เสร็จ (ต้องตรวจได้): docker-compose.yml มี service web (127.0.0.1:3430) · db (PostgreSQL 16) · nginx · mock-ai-0 · mock-ai-1 และมี .env.example (AI_MODE=mock · ENABLE_TEST_API=1 · TEST_KEY=hw-test-key · BUG_MODE=0 · MOCK_DELAY_MS=200 · STUDENT_TAG=hw-3a-omhr9x) · web/package.json · web/Dockerfile · web/tsconfig.json · web/next.config.mjs · logs/.gitkeep
ห้ามแก้หรือลบไฟล์ของบล็อกอื่น เขียนเฉพาะ docker-compose.yml
ห้ามทำงานนอกโฟลเดอร์ app/ ของแผนนี้
เมื่อเสร็จ ตอบสั้น ๆ 1–2 บรรทัดว่าเขียนไฟล์อะไร (path) และผ่านเกณฑ์เสร็จหรือไม่
~~~~

#### B02

`{"id": "B02", "depends_on": [], "difficulty": 2, "timeout": 900, "type": "debate", "accounts": ["yolo", "cyolo"], "judge": "yolo", "judge_difficulty": 2}`

~~~~text
เป้าหมายรวมของโปรเจกต์: สร้างระบบ CoolerCheck (ข้อ 10 · แทร็ก A · ป้ายเครื่อง hw-3a-omhr9x · nonce omhr9xwcstrx · SEED 4201905768) ให้ครบตามเอกสาร /workspace/cwn-a/hw/docs/ (USER-STORIES · REQUIREMENTS · DESIGN · TEST-DATA · BUGS-SECRET) และโจทย์ /workspace/cwn-a/spec/10_coolercheck.md + /workspace/cwn-a/spec/README.md: เว็บ Next.js + PostgreSQL (Outbox + Dispatcher) พอร์ต 3430 โหมดจำลองผ่าน NGINX least_conn + mock-ai-0/1 และชุด AI ที่รันบนเครื่องเช่า 2 GPU: เทรน YOLO11s 3 คลาส (cola · fanta · sprite) บน GPU 1 ใบไม่เกิน 60 นาที พร้อม baseline.pt จบ epoch 3, Serving FastAPI micro-batching พอร์ต 8101-8104 / 8201-8204 หลัง NGINX :8080 แบบ c1/c2/c3, สคริปต์วัดชุดลับ · loadgen · failover และ Live Training Dashboard · โค้ดอ้างอิงที่ใช้ต่อยอดได้: /workspace/cwn-a/ref/sitesafe/app (ระบบ YOLO11s + Next.js + Outbox + NGINX + 8x FastAPI ที่ใกล้เคียงที่สุด) · /workspace/cwn-a/ref/lab1_yolo · /workspace/cwn-a/ref/lab6_microbatch_lb · ห้ามใส่ค่า API key หรือ token จริงในไฟล์ใด
คุณรับผิดชอบบล็อก B02 (1 ใน 13 บล็อก): ตัดสินค่าเทรนและ serve: imgsz · epochs · batch · วิธีเลือก conf_threshold
รายละเอียดงาน: อ่าน /workspace/cwn-a/spec/10_coolercheck.md หัวข้อ 2-3, 6-8 · ข้อมูล: Training Set 1,547 ภาพ (ตู้เต็ม เฉลี่ย 27.6 ขวด) · Validation Set 486 ภาพ (เฉลี่ย 19.2 ขวด · ตู้ใกล้หมดมากกว่า) · ภาพ 1920x1080 · ขวดเล็กและเบียดกัน · GPU เป็น RTX 3090/4090 24 GB · status_agreement วัดจากสถานะ R1-R4 + G7 ของจำนวนต่อคลาส (ไม่ใช้ IoU) จึงไวต่อการนับขาด/เกินรอบเส้น T=10 · T=20 · N=1-3 · T=45 · เทรนต้องหยุดตาม epochs (ห้ามใช้ time= ของ Ultralytics)
ผลของบล็อกนี้คือเนื้อหาของไฟล์ /workspace/plans/cwn-a-coolercheck/app/ai/train/DECISION.md — ตอบเป็นเนื้อหาไฟล์ฉบับเต็มในคำตอบ ไม่ต้องเขียนไฟล์เอง (ระบบบันทึกคำตอบที่ถูกลงไฟล์นี้ให้)
เกณฑ์เสร็จ (ต้องตรวจได้): ระบุค่าเดียวของ imgsz · epochs (≥ 10) · batch · วิธีเลือก conf_threshold บน Validation Set พร้อมเหตุผล 3 ข้อที่อ้างเวลาเทรน ≤ 60 นาทีบน GPU 1 ใบ · p95 ≤ 1000 ms ที่ภาพ 1920x1080 · และ status_agreement ≥ 80.0
ห้ามแก้หรือลบไฟล์ใด ๆ ใน app/
ตอบเนื้อหาไฟล์ฉบับเต็มเท่านั้น
~~~~

#### B03

`{"id": "B03", "depends_on": ["B01"], "difficulty": 2, "timeout": 1200, "account": "yolo"}`

~~~~text
เป้าหมายรวมของโปรเจกต์: สร้างระบบ CoolerCheck (ข้อ 10 · แทร็ก A · ป้ายเครื่อง hw-3a-omhr9x · nonce omhr9xwcstrx · SEED 4201905768) ให้ครบตามเอกสาร /workspace/cwn-a/hw/docs/ (USER-STORIES · REQUIREMENTS · DESIGN · TEST-DATA · BUGS-SECRET) และโจทย์ /workspace/cwn-a/spec/10_coolercheck.md + /workspace/cwn-a/spec/README.md: เว็บ Next.js + PostgreSQL (Outbox + Dispatcher) พอร์ต 3430 โหมดจำลองผ่าน NGINX least_conn + mock-ai-0/1 และชุด AI ที่รันบนเครื่องเช่า 2 GPU: เทรน YOLO11s 3 คลาส (cola · fanta · sprite) บน GPU 1 ใบไม่เกิน 60 นาที พร้อม baseline.pt จบ epoch 3, Serving FastAPI micro-batching พอร์ต 8101-8104 / 8201-8204 หลัง NGINX :8080 แบบ c1/c2/c3, สคริปต์วัดชุดลับ · loadgen · failover และ Live Training Dashboard · โค้ดอ้างอิงที่ใช้ต่อยอดได้: /workspace/cwn-a/ref/sitesafe/app (ระบบ YOLO11s + Next.js + Outbox + NGINX + 8x FastAPI ที่ใกล้เคียงที่สุด) · /workspace/cwn-a/ref/lab1_yolo · /workspace/cwn-a/ref/lab6_microbatch_lb · ห้ามใส่ค่า API key หรือ token จริงในไฟล์ใด
คุณรับผิดชอบบล็อก B03 (1 ใน 13 บล็อก): PostgreSQL schema · migration · seed บัญชีทดสอบ
รายละเอียดงาน: อ่าน DESIGN.md หัวข้อ 2 (ER) · 4 (State) · 6 · ใช้ /workspace/cwn-a/ref/sitesafe/app/web/db/ เป็นต้นแบบ · ตาราง items ต้องมี status · original_status (เขียนครั้งเดียว) · seq · attempts · urgent · วันที่ส่งตาม Asia/Bangkok · x_request_id · x_upstream · จำนวน cola/fanta/sprite · overrides เพิ่มอย่างเดียว · dispatcher_state · upstream_stats · ดัชนีสำหรับ Outbox
ไฟล์ผลที่ต้องเขียน: /workspace/plans/cwn-a-coolercheck/app/web/db/schema.sql (โฟลเดอร์ทำงานร่วมของทีม = /workspace/plans/cwn-a-coolercheck/app)
เกณฑ์เสร็จ (ต้องตรวจได้): web/db/schema.sql · web/db/migrate.ts · web/db/seed.ts · web/lib/db.ts ครบทุกตารางตาม ER ใน DESIGN.md หัวข้อ 2 และ seed หน่วยงาน U1/U2 กับบัญชีทดสอบตาม DESIGN.md หัวข้อ 7 ส่วนที่ 2 (รหัสผ่าน Hw-test-pass) แบบรันซ้ำได้
ไฟล์ของบล็อกก่อนหน้าที่ต้องอ่านก่อนเริ่ม (อ่านเองจากไฟล์ ไม่ต้องให้ใครส่งเนื้อหามา):
- /workspace/plans/cwn-a-coolercheck/app/docker-compose.yml (ผลของ B01: โครงโปรเจกต์ Docker Compose · .env.example · Next.js scaffold)
ห้ามแก้หรือลบไฟล์ของบล็อกอื่น เขียนเฉพาะ web/db/schema.sql
ห้ามทำงานนอกโฟลเดอร์ app/ ของแผนนี้
เมื่อเสร็จ ตอบสั้น ๆ 1–2 บรรทัดว่าเขียนไฟล์อะไร (path) และผ่านเกณฑ์เสร็จหรือไม่
~~~~

#### B04

`{"id": "B04", "depends_on": ["B01"], "difficulty": 2, "timeout": 1200, "type": "review", "worker": "yolo", "reviewer": "cyolo", "max_rounds": 2, "review_difficulty": 2}`

เกณฑ์ของผู้ตรวจ (`criteria`):

~~~~text
web/lib/rules.ts เป็นที่เดียวของ R1-R4 + G7 + G1-G3 + G6 Retry-After + G8 + G9 + G10 และ BUG_MODE=1 ฝัง 3 บั๊กตาม BUGS-SECRET.md · web/tests/rules.test.ts ครอบทุกแถวของตารางค่าขอบในโจทย์หัวข้อ 5 และ TC-R1/R2/R3/R4/PRI ในหัวข้อ 9 แล้ว npm test ผ่านครบเมื่อ BUG_MODE=0 · ไฟล์ /workspace/plans/cwn-a-coolercheck/app/web/lib/rules.ts มีอยู่จริงและตรงโจทย์ (เปิดไฟล์ตรวจเอง)
~~~~

~~~~text
เป้าหมายรวมของโปรเจกต์: สร้างระบบ CoolerCheck (ข้อ 10 · แทร็ก A · ป้ายเครื่อง hw-3a-omhr9x · nonce omhr9xwcstrx · SEED 4201905768) ให้ครบตามเอกสาร /workspace/cwn-a/hw/docs/ (USER-STORIES · REQUIREMENTS · DESIGN · TEST-DATA · BUGS-SECRET) และโจทย์ /workspace/cwn-a/spec/10_coolercheck.md + /workspace/cwn-a/spec/README.md: เว็บ Next.js + PostgreSQL (Outbox + Dispatcher) พอร์ต 3430 โหมดจำลองผ่าน NGINX least_conn + mock-ai-0/1 และชุด AI ที่รันบนเครื่องเช่า 2 GPU: เทรน YOLO11s 3 คลาส (cola · fanta · sprite) บน GPU 1 ใบไม่เกิน 60 นาที พร้อม baseline.pt จบ epoch 3, Serving FastAPI micro-batching พอร์ต 8101-8104 / 8201-8204 หลัง NGINX :8080 แบบ c1/c2/c3, สคริปต์วัดชุดลับ · loadgen · failover และ Live Training Dashboard · โค้ดอ้างอิงที่ใช้ต่อยอดได้: /workspace/cwn-a/ref/sitesafe/app (ระบบ YOLO11s + Next.js + Outbox + NGINX + 8x FastAPI ที่ใกล้เคียงที่สุด) · /workspace/cwn-a/ref/lab1_yolo · /workspace/cwn-a/ref/lab6_microbatch_lb · ห้ามใส่ค่า API key หรือ token จริงในไฟล์ใด
คุณรับผิดชอบบล็อก B04 (1 ใน 13 บล็อก): กติกา R1-R4 · G1-G12 · BUG_MODE=1 · unit test ค่าขอบ
รายละเอียดงาน: อ่าน REQUIREMENTS.md (BR ทุกข้อพร้อมค่าขอบ 3 จุด) · BUGS-SECRET.md · /workspace/cwn-a/spec/10_coolercheck.md หัวข้อ 4-5 · T = cola+fanta+sprite · N = min ของ 3 ค่า · R1: T≥20 OK, 10≤T≤19 WARN, T<10 ALERT · R2: N=0 ALERT · R3: N=1 หรือ 2 อย่างน้อย WARN · R4: T=0 หรือ T>45 INVALID · G7 INVALID > ALERT > WARN > OK · G10 สีแดงเมื่ออัตราปกติ < 60.0 · ตัวแยกชื่อไฟล์จำลอง ^a(\d+)_f(\d+)_s(\d+) ชื่ออื่น = a8_f8_s8 · ห้ามมีคำใบ้เรื่องบั๊กในชื่อตัวแปรหรือคอมเมนต์ · ต้นแบบ /workspace/cwn-a/ref/sitesafe/app/web/lib/rules.ts
ไฟล์ผลที่ต้องเขียน: /workspace/plans/cwn-a-coolercheck/app/web/lib/rules.ts (โฟลเดอร์ทำงานร่วมของทีม = /workspace/plans/cwn-a-coolercheck/app)
เกณฑ์เสร็จ (ต้องตรวจได้): web/lib/rules.ts เป็นที่เดียวของ R1-R4 + G7 + G1-G3 + G6 Retry-After + G8 + G9 + G10 และ BUG_MODE=1 ฝัง 3 บั๊กตาม BUGS-SECRET.md · web/tests/rules.test.ts ครอบทุกแถวของตารางค่าขอบในโจทย์หัวข้อ 5 และ TC-R1/R2/R3/R4/PRI ในหัวข้อ 9 แล้ว npm test ผ่านครบเมื่อ BUG_MODE=0
ไฟล์ของบล็อกก่อนหน้าที่ต้องอ่านก่อนเริ่ม (อ่านเองจากไฟล์ ไม่ต้องให้ใครส่งเนื้อหามา):
- /workspace/plans/cwn-a-coolercheck/app/docker-compose.yml (ผลของ B01: โครงโปรเจกต์ Docker Compose · .env.example · Next.js scaffold)
ห้ามแก้หรือลบไฟล์ของบล็อกอื่น เขียนเฉพาะ web/lib/rules.ts
ห้ามทำงานนอกโฟลเดอร์ app/ ของแผนนี้
เมื่อเสร็จ ตอบสั้น ๆ 1–2 บรรทัดว่าเขียนไฟล์อะไร (path) และผ่านเกณฑ์เสร็จหรือไม่
~~~~

#### B05

`{"id": "B05", "depends_on": ["B01"], "difficulty": 2, "timeout": 900, "account": "cyolo"}`

~~~~text
เป้าหมายรวมของโปรเจกต์: สร้างระบบ CoolerCheck (ข้อ 10 · แทร็ก A · ป้ายเครื่อง hw-3a-omhr9x · nonce omhr9xwcstrx · SEED 4201905768) ให้ครบตามเอกสาร /workspace/cwn-a/hw/docs/ (USER-STORIES · REQUIREMENTS · DESIGN · TEST-DATA · BUGS-SECRET) และโจทย์ /workspace/cwn-a/spec/10_coolercheck.md + /workspace/cwn-a/spec/README.md: เว็บ Next.js + PostgreSQL (Outbox + Dispatcher) พอร์ต 3430 โหมดจำลองผ่าน NGINX least_conn + mock-ai-0/1 และชุด AI ที่รันบนเครื่องเช่า 2 GPU: เทรน YOLO11s 3 คลาส (cola · fanta · sprite) บน GPU 1 ใบไม่เกิน 60 นาที พร้อม baseline.pt จบ epoch 3, Serving FastAPI micro-batching พอร์ต 8101-8104 / 8201-8204 หลัง NGINX :8080 แบบ c1/c2/c3, สคริปต์วัดชุดลับ · loadgen · failover และ Live Training Dashboard · โค้ดอ้างอิงที่ใช้ต่อยอดได้: /workspace/cwn-a/ref/sitesafe/app (ระบบ YOLO11s + Next.js + Outbox + NGINX + 8x FastAPI ที่ใกล้เคียงที่สุด) · /workspace/cwn-a/ref/lab1_yolo · /workspace/cwn-a/ref/lab6_microbatch_lb · ห้ามใส่ค่า API key หรือ token จริงในไฟล์ใด
คุณรับผิดชอบบล็อก B05 (1 ใน 13 บล็อก): mock-ai-0/1 และ NGINX โหมดจำลอง
รายละเอียดงาน: อ่าน DESIGN.md หัวข้อ 5 และ 7 ส่วนที่ 3 · upstream mock-ai-0:8101 และ mock-ai-1:8201 · max_fails=1 fail_timeout=10s · proxy_next_upstream error timeout non_idempotent · add_header X-Request-Id และ X-Upstream · access_log ไปที่ /var/log/nginx/nginx_access.log (mount ออกเป็น logs/) · เขียนสั้นที่สุดที่ทำงานได้ ใช้ Node.js http ไม่ต้องมี dependency
ไฟล์ผลที่ต้องเขียน: /workspace/plans/cwn-a-coolercheck/app/mock-ai/server.js (โฟลเดอร์ทำงานร่วมของทีม = /workspace/plans/cwn-a-coolercheck/app)
เกณฑ์เสร็จ (ต้องตรวจได้): mock-ai/server.js + mock-ai/Dockerfile ตอบ GET /health และ POST /v1/detect ตาม schema แทร็ก A (raw.boxes · answer {cola,fanta,sprite}) จากชื่อไฟล์ ^a(\d+)_f(\d+)_s(\d+) (ชื่ออื่น = a8_f8_s8) รองรับ poison · fail2 · MOCK_DELAY_MS · Bearer และ nginx/nginx.conf ใช้ least_conn + failover + log_format hw ที่ลงท้าย hw-3a-omhr9x + client_max_body_size 32m
ไฟล์ของบล็อกก่อนหน้าที่ต้องอ่านก่อนเริ่ม (อ่านเองจากไฟล์ ไม่ต้องให้ใครส่งเนื้อหามา):
- /workspace/plans/cwn-a-coolercheck/app/docker-compose.yml (ผลของ B01: โครงโปรเจกต์ Docker Compose · .env.example · Next.js scaffold)
ห้ามแก้หรือลบไฟล์ของบล็อกอื่น เขียนเฉพาะ mock-ai/server.js
ห้ามทำงานนอกโฟลเดอร์ app/ ของแผนนี้
เมื่อเสร็จ ตอบสั้น ๆ 1–2 บรรทัดว่าเขียนไฟล์อะไร (path) และผ่านเกณฑ์เสร็จหรือไม่
~~~~

#### B09

`{"id": "B09", "depends_on": ["B01"], "difficulty": 3, "timeout": 1800, "account": "yolo"}`

~~~~text
เป้าหมายรวมของโปรเจกต์: สร้างระบบ CoolerCheck (ข้อ 10 · แทร็ก A · ป้ายเครื่อง hw-3a-omhr9x · nonce omhr9xwcstrx · SEED 4201905768) ให้ครบตามเอกสาร /workspace/cwn-a/hw/docs/ (USER-STORIES · REQUIREMENTS · DESIGN · TEST-DATA · BUGS-SECRET) และโจทย์ /workspace/cwn-a/spec/10_coolercheck.md + /workspace/cwn-a/spec/README.md: เว็บ Next.js + PostgreSQL (Outbox + Dispatcher) พอร์ต 3430 โหมดจำลองผ่าน NGINX least_conn + mock-ai-0/1 และชุด AI ที่รันบนเครื่องเช่า 2 GPU: เทรน YOLO11s 3 คลาส (cola · fanta · sprite) บน GPU 1 ใบไม่เกิน 60 นาที พร้อม baseline.pt จบ epoch 3, Serving FastAPI micro-batching พอร์ต 8101-8104 / 8201-8204 หลัง NGINX :8080 แบบ c1/c2/c3, สคริปต์วัดชุดลับ · loadgen · failover และ Live Training Dashboard · โค้ดอ้างอิงที่ใช้ต่อยอดได้: /workspace/cwn-a/ref/sitesafe/app (ระบบ YOLO11s + Next.js + Outbox + NGINX + 8x FastAPI ที่ใกล้เคียงที่สุด) · /workspace/cwn-a/ref/lab1_yolo · /workspace/cwn-a/ref/lab6_microbatch_lb · ห้ามใส่ค่า API key หรือ token จริงในไฟล์ใด
คุณรับผิดชอบบล็อก B09 (1 ใน 13 บล็อก): ไปป์ไลน์ข้อมูล · เทรน YOLO11s · baseline epoch 3 · วัด Validation
รายละเอียดงาน: imgsz · epochs · batch · conf_threshold รับจาก argument (ค่าเริ่มต้นชั่วคราว imgsz 1280 · epochs 30 · batch 8 · บล็อก B13 จะตั้งค่าเริ่มต้นจริงตามคำตัดสินของ B02) · /workspace/cwn-a/spec/10_coolercheck.md หัวข้อ 2-3, 6 · /workspace/cwn-a/spec/README.md หัวข้อ ระยะ M และ รูปแบบของไฟล์ผล · ห้ามแตะ split test · ไฟล์ผลเขียนลง ~/hw/results/train/ (ตั้งได้ด้วย env RESULTS_DIR) · ทุกบรรทัดของ train-log.csv และ val-log.csv มีช่อง tag = hw-3a-omhr9x · รองรับ --device cpu --fraction เพื่อซ้อมบน CPU · ต้นแบบ /workspace/cwn-a/ref/lab1_yolo/train.py และ eval.py · ข้อควรระวังจาก README: ถ้า import cv2 ล้มให้ติดตั้ง libgl1 libglib2.0-0
ไฟล์ผลที่ต้องเขียน: /workspace/plans/cwn-a-coolercheck/app/ai/train/train.py (โฟลเดอร์ทำงานร่วมของทีม = /workspace/plans/cwn-a-coolercheck/app)
เกณฑ์เสร็จ (ต้องตรวจได้): ai/train/prepare_data.py (ดาวน์โหลด soda-bottles v4 ด้วย ROBOFLOW_API_KEY จาก env · ใช้เฉพาะ train 1,547 + valid 486 · map coca-cola->cola · เขียน data.yaml · split.json · DATA-CARD.md) · ai/train/train.py (seed 4201905768 ทุกไลบรารี · GPU 1 ใบ · epochs ≥ 10 รับจาก argument · ไม่ใช้ time= · คัดลอก baseline.pt หลัง Ultralytics เซฟ epoch 3 เสร็จ · เขียน train-log.csv · val-log.csv · curves.png · train-config.json · model-card.json) · ai/train/eval_val.py (val_predictions.jsonl + status_agreement · wape ตามสูตรโจทย์หัวข้อ 6 · เลือก conf_threshold 1 ค่าบน validation)
ไฟล์ของบล็อกก่อนหน้าที่ต้องอ่านก่อนเริ่ม (อ่านเองจากไฟล์ ไม่ต้องให้ใครส่งเนื้อหามา):
- /workspace/plans/cwn-a-coolercheck/app/docker-compose.yml (ผลของ B01: โครงโปรเจกต์ Docker Compose · .env.example · Next.js scaffold)
ห้ามแก้หรือลบไฟล์ของบล็อกอื่น เขียนเฉพาะ ai/train/train.py
ห้ามทำงานนอกโฟลเดอร์ app/ ของแผนนี้
เมื่อเสร็จ ตอบสั้น ๆ 1–2 บรรทัดว่าเขียนไฟล์อะไร (path) และผ่านเกณฑ์เสร็จหรือไม่
~~~~

#### B10

`{"id": "B10", "depends_on": ["B01"], "difficulty": 3, "timeout": 1200, "account": "yolo"}`

~~~~text
เป้าหมายรวมของโปรเจกต์: สร้างระบบ CoolerCheck (ข้อ 10 · แทร็ก A · ป้ายเครื่อง hw-3a-omhr9x · nonce omhr9xwcstrx · SEED 4201905768) ให้ครบตามเอกสาร /workspace/cwn-a/hw/docs/ (USER-STORIES · REQUIREMENTS · DESIGN · TEST-DATA · BUGS-SECRET) และโจทย์ /workspace/cwn-a/spec/10_coolercheck.md + /workspace/cwn-a/spec/README.md: เว็บ Next.js + PostgreSQL (Outbox + Dispatcher) พอร์ต 3430 โหมดจำลองผ่าน NGINX least_conn + mock-ai-0/1 และชุด AI ที่รันบนเครื่องเช่า 2 GPU: เทรน YOLO11s 3 คลาส (cola · fanta · sprite) บน GPU 1 ใบไม่เกิน 60 นาที พร้อม baseline.pt จบ epoch 3, Serving FastAPI micro-batching พอร์ต 8101-8104 / 8201-8204 หลัง NGINX :8080 แบบ c1/c2/c3, สคริปต์วัดชุดลับ · loadgen · failover และ Live Training Dashboard · โค้ดอ้างอิงที่ใช้ต่อยอดได้: /workspace/cwn-a/ref/sitesafe/app (ระบบ YOLO11s + Next.js + Outbox + NGINX + 8x FastAPI ที่ใกล้เคียงที่สุด) · /workspace/cwn-a/ref/lab1_yolo · /workspace/cwn-a/ref/lab6_microbatch_lb · ห้ามใส่ค่า API key หรือ token จริงในไฟล์ใด
คุณรับผิดชอบบล็อก B10 (1 ใน 13 บล็อก): GPU Serving: FastAPI micro-batching 8 พอร์ต · NGINX c1/c2/c3 · start.sh
รายละเอียดงาน: imgsz และ CONF_THRESHOLD รับจาก env (B13 ตั้งค่าเริ่มต้นตามคำตัดสินของ B02) · /workspace/cwn-a/spec/README.md หัวข้อ ตาราง 2 แทร็ก · การวัด Serving · รูปแบบล็อก NGINX · DESIGN.md หัวข้อ 5 · ล็อก NGINX เขียนที่ ~/hw/results/serving/nginx_access.log และ nginx_error.log ไฟล์เดียวต่อเนื่อง ห้ามหมุน · GPU 0 ใช้พอร์ต 8101-8104 · GPU 1 ใช้ 8201-8204 · ต้นแบบ /workspace/cwn-a/ref/sitesafe/app/ai/serving/ และ /workspace/cwn-a/ref/lab6_microbatch_lb/
ไฟล์ผลที่ต้องเขียน: /workspace/plans/cwn-a-coolercheck/app/ai/serve/server.py (โฟลเดอร์ทำงานร่วมของทีม = /workspace/plans/cwn-a-coolercheck/app)
เกณฑ์เสร็จ (ต้องตรวจได้): ai/serve/server.py (FastAPI micro-batch โหลด MODEL_PATH คืน raw.boxes ทุกกรอบ conf ≥ 0.10 ด้วย cls coca-cola/fanta/sprite และ xyxy เป็นพิกเซลภาพต้นฉบับ + answer นับที่ conf ≥ CONF_THRESHOLD) · ai/serve/nginx.conf (c3: 8101-8104 + 8201-8204 · least_conn · failover · log_format hw ... hw-3a-omhr9x · client_max_body_size 32m · Bearer จากไฟล์ include ที่ไม่ commit) · nginx_c1.conf · nginx_c2.conf · ai/serve/start.sh เปิด/ปิด/หยุดกลุ่ม GPU 1 ได้
ไฟล์ของบล็อกก่อนหน้าที่ต้องอ่านก่อนเริ่ม (อ่านเองจากไฟล์ ไม่ต้องให้ใครส่งเนื้อหามา):
- /workspace/plans/cwn-a-coolercheck/app/docker-compose.yml (ผลของ B01: โครงโปรเจกต์ Docker Compose · .env.example · Next.js scaffold)
ห้ามแก้หรือลบไฟล์ของบล็อกอื่น เขียนเฉพาะ ai/serve/server.py
ห้ามทำงานนอกโฟลเดอร์ app/ ของแผนนี้
เมื่อเสร็จ ตอบสั้น ๆ 1–2 บรรทัดว่าเขียนไฟล์อะไร (path) และผ่านเกณฑ์เสร็จหรือไม่
~~~~

#### B11

`{"id": "B11", "depends_on": ["B10"], "difficulty": 3, "timeout": 1200, "account": "yolo"}`

~~~~text
เป้าหมายรวมของโปรเจกต์: สร้างระบบ CoolerCheck (ข้อ 10 · แทร็ก A · ป้ายเครื่อง hw-3a-omhr9x · nonce omhr9xwcstrx · SEED 4201905768) ให้ครบตามเอกสาร /workspace/cwn-a/hw/docs/ (USER-STORIES · REQUIREMENTS · DESIGN · TEST-DATA · BUGS-SECRET) และโจทย์ /workspace/cwn-a/spec/10_coolercheck.md + /workspace/cwn-a/spec/README.md: เว็บ Next.js + PostgreSQL (Outbox + Dispatcher) พอร์ต 3430 โหมดจำลองผ่าน NGINX least_conn + mock-ai-0/1 และชุด AI ที่รันบนเครื่องเช่า 2 GPU: เทรน YOLO11s 3 คลาส (cola · fanta · sprite) บน GPU 1 ใบไม่เกิน 60 นาที พร้อม baseline.pt จบ epoch 3, Serving FastAPI micro-batching พอร์ต 8101-8104 / 8201-8204 หลัง NGINX :8080 แบบ c1/c2/c3, สคริปต์วัดชุดลับ · loadgen · failover และ Live Training Dashboard · โค้ดอ้างอิงที่ใช้ต่อยอดได้: /workspace/cwn-a/ref/sitesafe/app (ระบบ YOLO11s + Next.js + Outbox + NGINX + 8x FastAPI ที่ใกล้เคียงที่สุด) · /workspace/cwn-a/ref/lab1_yolo · /workspace/cwn-a/ref/lab6_microbatch_lb · ห้ามใส่ค่า API key หรือ token จริงในไฟล์ใด
คุณรับผิดชอบบล็อก B11 (1 ใน 13 บล็อก): สคริปต์วัดชุดลับ · loadgen c1/c2/c3 · failover · สรุปผล
รายละเอียดงาน: อ่าน /workspace/cwn-a/spec/README.md หัวข้อ ค่าที่ได้จาก nonce · การวัดคุณภาพบนชุดวัดผลลับ · การวัด Serving · รูปแบบของไฟล์ผล · Failover (คำขอที่ค้างตอนหยุด upstream นับเป็นช่วง [30, 40)) · ห้ามส่งภาพชุดลับไปที่อื่นนอกจาก NGINX บนเครื่องเช่า · ไฟล์ผลเขียนลง ~/hw/results/quality/ และ ~/hw/results/serving/ · ต้นแบบ /workspace/cwn-a/ref/sitesafe/app/ai/serving/loadgen.py และ /workspace/cwn-a/ref/lab6_microbatch_lb/
ไฟล์ผลที่ต้องเขียน: /workspace/plans/cwn-a-coolercheck/app/ai/loadgen/loadgen.py (โฟลเดอร์ทำงานร่วมของทีม = /workspace/plans/cwn-a-coolercheck/app)
เกณฑ์เสร็จ (ต้องตรวจได้): ai/eval/eval_hidden.py (อ่าน manifest.csv · เรียงตาม ORDER จาก nonce omhr9xwcstrx · ยิงผ่าน NGINX :8080 พร้อมกัน 4 คำขอ · เขียน baseline_predictions.jsonl และ predictions.jsonl ตาม schema · บันทึก X-Request-Id/X-Upstream จาก header จริง) · ai/loadgen/loadgen.py (ไล่ระดับผู้ใช้ตาม README · ผู้ใช้ u ครั้งที่ j ใช้ ORDER[(u+j) % len] · loadgen_raw.jsonl + summary.json · percentile แบบ nearest-rank) · ai/loadgen/failover.py (failover_timeline.json) · ทั้งหมดรันกับข้อมูลตัวอย่างได้โดยไม่ต้องมี GPU
ไฟล์ของบล็อกก่อนหน้าที่ต้องอ่านก่อนเริ่ม (อ่านเองจากไฟล์ ไม่ต้องให้ใครส่งเนื้อหามา):
- /workspace/plans/cwn-a-coolercheck/app/ai/serve/server.py (ผลของ B10: GPU Serving: FastAPI micro-batching 8 พอร์ต · NGINX c1/c2/c3 · start.sh)
ห้ามแก้หรือลบไฟล์ของบล็อกอื่น เขียนเฉพาะ ai/loadgen/loadgen.py
ห้ามทำงานนอกโฟลเดอร์ app/ ของแผนนี้
เมื่อเสร็จ ตอบสั้น ๆ 1–2 บรรทัดว่าเขียนไฟล์อะไร (path) และผ่านเกณฑ์เสร็จหรือไม่
~~~~

#### B07

`{"id": "B07", "depends_on": ["B03", "B04"], "difficulty": 3, "timeout": 1800, "account": "yolo"}`

~~~~text
เป้าหมายรวมของโปรเจกต์: สร้างระบบ CoolerCheck (ข้อ 10 · แทร็ก A · ป้ายเครื่อง hw-3a-omhr9x · nonce omhr9xwcstrx · SEED 4201905768) ให้ครบตามเอกสาร /workspace/cwn-a/hw/docs/ (USER-STORIES · REQUIREMENTS · DESIGN · TEST-DATA · BUGS-SECRET) และโจทย์ /workspace/cwn-a/spec/10_coolercheck.md + /workspace/cwn-a/spec/README.md: เว็บ Next.js + PostgreSQL (Outbox + Dispatcher) พอร์ต 3430 โหมดจำลองผ่าน NGINX least_conn + mock-ai-0/1 และชุด AI ที่รันบนเครื่องเช่า 2 GPU: เทรน YOLO11s 3 คลาส (cola · fanta · sprite) บน GPU 1 ใบไม่เกิน 60 นาที พร้อม baseline.pt จบ epoch 3, Serving FastAPI micro-batching พอร์ต 8101-8104 / 8201-8204 หลัง NGINX :8080 แบบ c1/c2/c3, สคริปต์วัดชุดลับ · loadgen · failover และ Live Training Dashboard · โค้ดอ้างอิงที่ใช้ต่อยอดได้: /workspace/cwn-a/ref/sitesafe/app (ระบบ YOLO11s + Next.js + Outbox + NGINX + 8x FastAPI ที่ใกล้เคียงที่สุด) · /workspace/cwn-a/ref/lab1_yolo · /workspace/cwn-a/ref/lab6_microbatch_lb · ห้ามใส่ค่า API key หรือ token จริงในไฟล์ใด
คุณรับผิดชอบบล็อก B07 (1 ใน 13 บล็อก): Next.js API routes: auth · submit · results · override · report · telemetry · test API
รายละเอียดงาน: อ่าน REQUIREMENTS.md (FR และ BR) · DESIGN.md หัวข้อ 6-7 · ใช้ pg advisory lock กัน race ของ G6 · วันที่ตาม Asia/Bangkok · ต้นแบบ /workspace/cwn-a/ref/sitesafe/app/web/app/api/
ไฟล์ผลที่ต้องเขียน: /workspace/plans/cwn-a-coolercheck/app/web/app/api/submit/route.ts (โฟลเดอร์ทำงานร่วมของทีม = /workspace/plans/cwn-a-coolercheck/app)
เกณฑ์เสร็จ (ต้องตรวจได้): ครบทุก route ตาม DESIGN.md หัวข้อ 5-7: /api/health ตอบ 200 · auth login/logout/me · submit (G1-G3 · G2 ตรวจ JPEG/PNG และ ≤ 5,242,880 ไบต์ · G6 HTTP 429 + Retry-After) · results · override (G8) · report + CSV (G9-G11) · telemetry · test API ที่ต้องมี X-Test-Key และเปิดเฉพาะ ENABLE_TEST_API=1 · RBAC ตาม G12 ทุก route
ไฟล์ของบล็อกก่อนหน้าที่ต้องอ่านก่อนเริ่ม (อ่านเองจากไฟล์ ไม่ต้องให้ใครส่งเนื้อหามา):
- /workspace/plans/cwn-a-coolercheck/app/web/db/schema.sql (ผลของ B03: PostgreSQL schema · migration · seed บัญชีทดสอบ)
- /workspace/plans/cwn-a-coolercheck/app/web/lib/rules.ts (ผลของ B04: กติกา R1-R4 · G1-G12 · BUG_MODE=1 · unit test ค่าขอบ)
ห้ามแก้หรือลบไฟล์ของบล็อกอื่น เขียนเฉพาะ web/app/api/submit/route.ts
ห้ามทำงานนอกโฟลเดอร์ app/ ของแผนนี้
เมื่อเสร็จ ตอบสั้น ๆ 1–2 บรรทัดว่าเขียนไฟล์อะไร (path) และผ่านเกณฑ์เสร็จหรือไม่
~~~~

#### B06

`{"id": "B06", "depends_on": ["B03", "B04", "B05"], "difficulty": 3, "timeout": 1800, "account": "yolo"}`

~~~~text
เป้าหมายรวมของโปรเจกต์: สร้างระบบ CoolerCheck (ข้อ 10 · แทร็ก A · ป้ายเครื่อง hw-3a-omhr9x · nonce omhr9xwcstrx · SEED 4201905768) ให้ครบตามเอกสาร /workspace/cwn-a/hw/docs/ (USER-STORIES · REQUIREMENTS · DESIGN · TEST-DATA · BUGS-SECRET) และโจทย์ /workspace/cwn-a/spec/10_coolercheck.md + /workspace/cwn-a/spec/README.md: เว็บ Next.js + PostgreSQL (Outbox + Dispatcher) พอร์ต 3430 โหมดจำลองผ่าน NGINX least_conn + mock-ai-0/1 และชุด AI ที่รันบนเครื่องเช่า 2 GPU: เทรน YOLO11s 3 คลาส (cola · fanta · sprite) บน GPU 1 ใบไม่เกิน 60 นาที พร้อม baseline.pt จบ epoch 3, Serving FastAPI micro-batching พอร์ต 8101-8104 / 8201-8204 หลัง NGINX :8080 แบบ c1/c2/c3, สคริปต์วัดชุดลับ · loadgen · failover และ Live Training Dashboard · โค้ดอ้างอิงที่ใช้ต่อยอดได้: /workspace/cwn-a/ref/sitesafe/app (ระบบ YOLO11s + Next.js + Outbox + NGINX + 8x FastAPI ที่ใกล้เคียงที่สุด) · /workspace/cwn-a/ref/lab1_yolo · /workspace/cwn-a/ref/lab6_microbatch_lb · ห้ามใส่ค่า API key หรือ token จริงในไฟล์ใด
คุณรับผิดชอบบล็อก B06 (1 ใน 13 บล็อก): Outbox Dispatcher: G4 4:1 · G5 ลองซ้ำ 3 ครั้ง · upstream_stats
รายละเอียดงาน: อ่าน DESIGN.md หัวข้อ 3, 4, 6 และ REQUIREMENTS.md G3-G6 · รันเป็น loop ใน process ของ web (ไม่เพิ่ม service) หยุด/เริ่มได้ผ่าน dispatcher_state · X-Upstream อาจมีหลายที่อยู่คั่นด้วยจุลภาคเมื่อ NGINX ลองซ้ำ ให้บันทึกตามที่ได้รับ · AI_MODE=gpu ส่งไปที่ AI_BASE_URL (NGINX :8080 ของเครื่องเช่า) พร้อม Bearer จาก env · ต้นแบบ /workspace/cwn-a/ref/sitesafe/app/web/dispatcher/index.ts
ไฟล์ผลที่ต้องเขียน: /workspace/plans/cwn-a-coolercheck/app/web/dispatcher/index.ts (โฟลเดอร์ทำงานร่วมของทีม = /workspace/plans/cwn-a-coolercheck/app)
เกณฑ์เสร็จ (ต้องตรวจได้): web/dispatcher/index.ts หยิบงานด้วย FOR UPDATE SKIP LOCKED ตาม G4 (ด่วน 4 : ปกติ 1) กำหนด seq ครั้งแรกเท่านั้น ลองซ้ำตาม G5 ไม่เกิน 3 ครั้งพร้อม header X-Attempt บันทึก X-Request-Id/X-Upstream ตามที่ NGINX ส่ง เรียก rules.ts ตัดสินสถานะ และอัปเดต upstream_stats ให้ /telemetry
ไฟล์ของบล็อกก่อนหน้าที่ต้องอ่านก่อนเริ่ม (อ่านเองจากไฟล์ ไม่ต้องให้ใครส่งเนื้อหามา):
- /workspace/plans/cwn-a-coolercheck/app/web/db/schema.sql (ผลของ B03: PostgreSQL schema · migration · seed บัญชีทดสอบ)
- /workspace/plans/cwn-a-coolercheck/app/web/lib/rules.ts (ผลของ B04: กติกา R1-R4 · G1-G12 · BUG_MODE=1 · unit test ค่าขอบ)
- /workspace/plans/cwn-a-coolercheck/app/mock-ai/server.js (ผลของ B05: mock-ai-0/1 และ NGINX โหมดจำลอง)
ห้ามแก้หรือลบไฟล์ของบล็อกอื่น เขียนเฉพาะ web/dispatcher/index.ts
ห้ามทำงานนอกโฟลเดอร์ app/ ของแผนนี้
เมื่อเสร็จ ตอบสั้น ๆ 1–2 บรรทัดว่าเขียนไฟล์อะไร (path) และผ่านเกณฑ์เสร็จหรือไม่
~~~~

#### B12

`{"id": "B12", "depends_on": ["B09"], "difficulty": 2, "timeout": 1200, "account": "yolo"}`

~~~~text
เป้าหมายรวมของโปรเจกต์: สร้างระบบ CoolerCheck (ข้อ 10 · แทร็ก A · ป้ายเครื่อง hw-3a-omhr9x · nonce omhr9xwcstrx · SEED 4201905768) ให้ครบตามเอกสาร /workspace/cwn-a/hw/docs/ (USER-STORIES · REQUIREMENTS · DESIGN · TEST-DATA · BUGS-SECRET) และโจทย์ /workspace/cwn-a/spec/10_coolercheck.md + /workspace/cwn-a/spec/README.md: เว็บ Next.js + PostgreSQL (Outbox + Dispatcher) พอร์ต 3430 โหมดจำลองผ่าน NGINX least_conn + mock-ai-0/1 และชุด AI ที่รันบนเครื่องเช่า 2 GPU: เทรน YOLO11s 3 คลาส (cola · fanta · sprite) บน GPU 1 ใบไม่เกิน 60 นาที พร้อม baseline.pt จบ epoch 3, Serving FastAPI micro-batching พอร์ต 8101-8104 / 8201-8204 หลัง NGINX :8080 แบบ c1/c2/c3, สคริปต์วัดชุดลับ · loadgen · failover และ Live Training Dashboard · โค้ดอ้างอิงที่ใช้ต่อยอดได้: /workspace/cwn-a/ref/sitesafe/app (ระบบ YOLO11s + Next.js + Outbox + NGINX + 8x FastAPI ที่ใกล้เคียงที่สุด) · /workspace/cwn-a/ref/lab1_yolo · /workspace/cwn-a/ref/lab6_microbatch_lb · ห้ามใส่ค่า API key หรือ token จริงในไฟล์ใด
คุณรับผิดชอบบล็อก B12 (1 ใน 13 บล็อก): Live Training Dashboard 1280x720 และสคริปต์จับภาพทุก 20 วินาที
รายละเอียดงาน: อ่าน /workspace/cwn-a/spec/README.md หัวข้อ ระบบหลักฐาน (timelapse · ขนาดไฟล์สูงสุด) · ใช้ Python stdlib หรือ FastAPI ที่ติดตั้งอยู่แล้ว · จับภาพด้วย Playwright headless หรือ chromium --screenshot · ทำงานได้เมื่อไม่มี GPU (แสดงว่าไม่พบ GPU)
ไฟล์ผลที่ต้องเขียน: /workspace/plans/cwn-a-coolercheck/app/dashboard/server.py (โฟลเดอร์ทำงานร่วมของทีม = /workspace/plans/cwn-a-coolercheck/app)
เกณฑ์เสร็จ (ต้องตรวจได้): dashboard/server.py เสิร์ฟหน้า 1280x720 ที่อ่าน train-log.csv · val-log.csv · nvidia-smi สดและแสดงตามที่ README หัวข้อ timelapse กำหนด (มุมจอมีนาฬิกา UTC วินาที · nonce · sha สั้นของ commit ล่าสุดใน ~/evidence · phase ปัจจุบันจาก ~/hw/PHASE) และ dashboard/capture.sh จับภาพทุก 20 วินาทีเป็น JPEG ≤ 150 KB แล้วรวมเป็นวิดีโอด้วย ffmpeg
ไฟล์ของบล็อกก่อนหน้าที่ต้องอ่านก่อนเริ่ม (อ่านเองจากไฟล์ ไม่ต้องให้ใครส่งเนื้อหามา):
- /workspace/plans/cwn-a-coolercheck/app/ai/train/train.py (ผลของ B09: ไปป์ไลน์ข้อมูล · เทรน YOLO11s · baseline epoch 3 · วัด Validation)
ห้ามแก้หรือลบไฟล์ของบล็อกอื่น เขียนเฉพาะ dashboard/server.py
ห้ามทำงานนอกโฟลเดอร์ app/ ของแผนนี้
เมื่อเสร็จ ตอบสั้น ๆ 1–2 บรรทัดว่าเขียนไฟล์อะไร (path) และผ่านเกณฑ์เสร็จหรือไม่
~~~~

#### B08

`{"id": "B08", "depends_on": ["B07"], "difficulty": 3, "timeout": 1800, "account": "yolo"}`

~~~~text
เป้าหมายรวมของโปรเจกต์: สร้างระบบ CoolerCheck (ข้อ 10 · แทร็ก A · ป้ายเครื่อง hw-3a-omhr9x · nonce omhr9xwcstrx · SEED 4201905768) ให้ครบตามเอกสาร /workspace/cwn-a/hw/docs/ (USER-STORIES · REQUIREMENTS · DESIGN · TEST-DATA · BUGS-SECRET) และโจทย์ /workspace/cwn-a/spec/10_coolercheck.md + /workspace/cwn-a/spec/README.md: เว็บ Next.js + PostgreSQL (Outbox + Dispatcher) พอร์ต 3430 โหมดจำลองผ่าน NGINX least_conn + mock-ai-0/1 และชุด AI ที่รันบนเครื่องเช่า 2 GPU: เทรน YOLO11s 3 คลาส (cola · fanta · sprite) บน GPU 1 ใบไม่เกิน 60 นาที พร้อม baseline.pt จบ epoch 3, Serving FastAPI micro-batching พอร์ต 8101-8104 / 8201-8204 หลัง NGINX :8080 แบบ c1/c2/c3, สคริปต์วัดชุดลับ · loadgen · failover และ Live Training Dashboard · โค้ดอ้างอิงที่ใช้ต่อยอดได้: /workspace/cwn-a/ref/sitesafe/app (ระบบ YOLO11s + Next.js + Outbox + NGINX + 8x FastAPI ที่ใกล้เคียงที่สุด) · /workspace/cwn-a/ref/lab1_yolo · /workspace/cwn-a/ref/lab6_microbatch_lb · ห้ามใส่ค่า API key หรือ token จริงในไฟล์ใด
คุณรับผิดชอบบล็อก B08 (1 ใน 13 บล็อก): หน้าเว็บทุกหน้า พร้อม data-testid และ build-stamp
รายละเอียดงาน: data-testid เป็นสัญญากับชุดทดสอบของผู้สอน (หมวด V · K14) ต้องตรงตัวอักษรทุกตัว · RBAC redirect/403 ตาม G12 · หน้า results แสดงได้ ≥ 300 แถวในหน้าเดียว · ต้นแบบ /workspace/cwn-a/ref/sitesafe/app/web/app/ และ components/
ไฟล์ผลที่ต้องเขียน: /workspace/plans/cwn-a-coolercheck/app/web/app/results/page.tsx (โฟลเดอร์ทำงานร่วมของทีม = /workspace/plans/cwn-a-coolercheck/app)
เกณฑ์เสร็จ (ต้องตรวจได้): ครบทุกหน้าใน DESIGN.md หัวข้อ 7 ส่วนที่ 4 (login · submit · results · report · telemetry) มี data-testid และ data-* ตรงตามตารางทุกตัว และทุกหน้ามี build-stamp แสดง STUDENT_TAG · AI_MODE · commit แบบสั้น · เวลา UTC ของเซิร์ฟเวอร์ (โหมด gpu แสดง instance id ของ Vast.ai)
ไฟล์ของบล็อกก่อนหน้าที่ต้องอ่านก่อนเริ่ม (อ่านเองจากไฟล์ ไม่ต้องให้ใครส่งเนื้อหามา):
- /workspace/plans/cwn-a-coolercheck/app/web/app/api/submit/route.ts (ผลของ B07: Next.js API routes: auth · submit · results · override · report · telemetry · test API)
ห้ามแก้หรือลบไฟล์ของบล็อกอื่น เขียนเฉพาะ web/app/results/page.tsx
ห้ามทำงานนอกโฟลเดอร์ app/ ของแผนนี้
เมื่อเสร็จ ตอบสั้น ๆ 1–2 บรรทัดว่าเขียนไฟล์อะไร (path) และผ่านเกณฑ์เสร็จหรือไม่
~~~~

#### B13

`{"id": "B13", "depends_on": ["B02", "B06", "B08", "B11", "B12"], "difficulty": 3, "timeout": 2400, "account": "yolo"}`

~~~~text
เป้าหมายรวมของโปรเจกต์: สร้างระบบ CoolerCheck (ข้อ 10 · แทร็ก A · ป้ายเครื่อง hw-3a-omhr9x · nonce omhr9xwcstrx · SEED 4201905768) ให้ครบตามเอกสาร /workspace/cwn-a/hw/docs/ (USER-STORIES · REQUIREMENTS · DESIGN · TEST-DATA · BUGS-SECRET) และโจทย์ /workspace/cwn-a/spec/10_coolercheck.md + /workspace/cwn-a/spec/README.md: เว็บ Next.js + PostgreSQL (Outbox + Dispatcher) พอร์ต 3430 โหมดจำลองผ่าน NGINX least_conn + mock-ai-0/1 และชุด AI ที่รันบนเครื่องเช่า 2 GPU: เทรน YOLO11s 3 คลาส (cola · fanta · sprite) บน GPU 1 ใบไม่เกิน 60 นาที พร้อม baseline.pt จบ epoch 3, Serving FastAPI micro-batching พอร์ต 8101-8104 / 8201-8204 หลัง NGINX :8080 แบบ c1/c2/c3, สคริปต์วัดชุดลับ · loadgen · failover และ Live Training Dashboard · โค้ดอ้างอิงที่ใช้ต่อยอดได้: /workspace/cwn-a/ref/sitesafe/app (ระบบ YOLO11s + Next.js + Outbox + NGINX + 8x FastAPI ที่ใกล้เคียงที่สุด) · /workspace/cwn-a/ref/lab1_yolo · /workspace/cwn-a/ref/lab6_microbatch_lb · ห้ามใส่ค่า API key หรือ token จริงในไฟล์ใด
คุณรับผิดชอบบล็อก B13 (1 ใน 13 บล็อก): รวมระบบ · รันโหมดจำลองด้วย docker compose · smoke test
รายละเอียดงาน: อ่าน {{file:B02}} แล้วตั้งค่าเริ่มต้นของ imgsz · epochs · batch · CONF_THRESHOLD ใน ai/train/train.py และ ai/serve/ ให้ตรงคำตัดสิน · แก้ไฟล์ของบล็อกอื่นได้เพื่อให้ระบบรวมกันทำงาน · ไล่ตรวจตาม DESIGN.md หัวข้อ 7 ส่วนที่ 5 (V1-V17) ข้อที่ตรวจได้ด้วย curl หรือสคริปต์ · ห้าม commit .env · ปิด container ด้วย docker compose down -v เมื่อจบ
ไฟล์ผลที่ต้องเขียน: /workspace/plans/cwn-a-coolercheck/app/TEST.md (โฟลเดอร์ทำงานร่วมของทีม = /workspace/plans/cwn-a-coolercheck/app)
เกณฑ์เสร็จ (ต้องตรวจได้): cp .env.example .env && docker compose up -d --build ผ่านจริง · GET http://127.0.0.1:3430/api/health ตอบ 200 · npm test ผ่าน · smoke test ส่งชุดไฟล์จำลองครอบ R1-R4/G7 และ urgent/G4 · หยุด mock-ai-1 แล้วงานยังไม่เป็น ERROR · logs/nginx_access.log มีทั้ง 2 upstream ในรูปแบบ log_format hw · บันทึกคำสั่งและผลจริงลง TEST.md
ไฟล์ของบล็อกก่อนหน้าที่ต้องอ่านก่อนเริ่ม (อ่านเองจากไฟล์ ไม่ต้องให้ใครส่งเนื้อหามา):
- {{file:B02}} (ผลของ B02: ตัดสินค่าเทรนและ serve: imgsz · epochs · batch · วิธีเลือก conf_threshold)
- /workspace/plans/cwn-a-coolercheck/app/web/dispatcher/index.ts (ผลของ B06: Outbox Dispatcher: G4 4:1 · G5 ลองซ้ำ 3 ครั้ง · upstream_stats)
- /workspace/plans/cwn-a-coolercheck/app/web/app/results/page.tsx (ผลของ B08: หน้าเว็บทุกหน้า พร้อม data-testid และ build-stamp)
- /workspace/plans/cwn-a-coolercheck/app/ai/loadgen/loadgen.py (ผลของ B11: สคริปต์วัดชุดลับ · loadgen c1/c2/c3 · failover · สรุปผล)
- /workspace/plans/cwn-a-coolercheck/app/dashboard/server.py (ผลของ B12: Live Training Dashboard 1280x720 และสคริปต์จับภาพทุก 20 วินาที)
บล็อกนี้เป็นบล็อกรวมระบบ/ทดสอบสุดท้าย (รันคนเดียว) แก้ไฟล์ของบล็อกอื่นได้เท่าที่จำเป็นเพื่อรวมและทดสอบ
ห้ามทำงานนอกโฟลเดอร์ app/ ของแผนนี้
เมื่อเสร็จ ตอบสั้น ๆ 1–2 บรรทัดว่าเขียนไฟล์อะไร (path) และผ่านเกณฑ์เสร็จหรือไม่
~~~~

## ระยะ D

### D1 · Test Charter และสำรวจเว็บ (`test/CHARTERS.md` · `test/EXPLORATION.md`)

ผู้ใช้สั่ง `/show-me-your-work ทำไปเรื่อยๆจนถึง step ที่ต้องเช่า gpu เลย แล้วลอง spawn agent ใหม่มาตรวจแล้วให้คะแนนทีละขั้นด้วย เดี๋ยวผมมาดูผลตอนเย็น` · Claude Code (Claude Opus 5.5) ทำ D1 เองในเซสชันหลัก ไม่ได้ส่งพรอมต์แยกให้ agent อื่น · ลำดับงาน: เขียนผลที่คาดของทุก charter จาก `docs/` ก่อนเปิดเว็บ → เปิดเว็บโหมดจำลอง → สำรวจด้วย `playwright-cli` → บันทึกผลที่พบเทียบผลที่คาดใน `EXPLORATION.md`

### D2 · D3 · Test Plan และตรวจไขว้โดย CLI อีกค่าย (agent-team)

งาน `review`: ผู้เขียน `yolo` (Claude) · ผู้ตรวจ `cyolo` (Codex) · พรอมต์และเกณฑ์ด้านล่างคัดจาก `graph.json` ของแต่ละรัน

#### D2 · รัน `cwn-a-d23-20261215-133229`

`{"id": "D2", "depends_on": [], "difficulty": 3, "timeout": 2400, "type": "review", "worker": "yolo", "reviewer": "cyolo", "max_rounds": 2, "review_difficulty": 2}`

เกณฑ์ของผู้ตรวจ (`criteria`):

~~~~text
ผู้ตรวจไขว้ Test Plan (D3) · เปิดไฟล์ C:/Program Files/Git/workspace/cwn-a-d/test/TEST-PLAN.md เองแล้วเทียบกับ C:/Program Files/Git/workspace/cwn-a-d/docs/REQUIREMENTS.md · C:/Program Files/Git/workspace/cwn-a-d/spec/10_coolercheck.md หัวข้อ 5 และ 9 · C:/Program Files/Git/workspace/cwn-a-d/spec/README.md หัวข้อ กติกากลาง และเกณฑ์ D2a–D2d
ตรวจ: (1) แถว `| TC-` ≥ 30 · (2) Test Case ขั้นต่ำหัวข้อ 9 ครบทุกรหัสและผลที่คาดตรงโจทย์ · (3) ค่าขอบและผลที่คาดของ R1–R4 และ G1–G12 ตรงเอกสาร · (4) ทุก FR และ BR มี Test Case ใน Traceability · (5) Exit Criteria เป็นตัวเลข ≥ 2 ข้อ · (6) ทุก Test Case ทำได้จริงในโหมดจำลองและผลที่คาดตรวจได้
รายงานทุกข้อที่พบเป็นรายการ: ระดับ (สูง/กลาง/ต่ำ) · ตำแหน่ง (รหัส TC หรือหัวข้อ) · ปัญหา · วิธีแก้ที่เสนอ · ข้อที่ทำให้เสียคะแนน D2 หรือผลที่คาดผิดจากโจทย์ให้เป็นระดับสูง · อนุมัติเมื่อไม่เหลือข้อระดับสูง
~~~~

~~~~text
เป้าหมาย: เขียน Test Plan ระยะ D2 ของระบบ CoolerCheck (ข้อ 10 · แทร็ก A) ให้ผ่านเกณฑ์ D2a–D2d ของ C:/Program Files/Git/workspace/cwn-a-d/spec/README.md แล้วให้ CLI อีกค่ายตรวจไขว้ (D3) · ห้ามเปิดหรือค้นหาไฟล์ BUGS-SECRET.md (ไม่มีใน workspace นี้และห้ามหาจากที่อื่น) · ห้ามใส่ key หรือ token จริง
คุณเป็นผู้เขียน Test Plan · workspace = C:/Program Files/Git/workspace/cwn-a-d (อ่านได้ทุกไฟล์ในนี้ เขียนได้เฉพาะ C:/Program Files/Git/workspace/cwn-a-d/test/TEST-PLAN.md)
อ่านก่อนเขียน:
- C:/Program Files/Git/workspace/cwn-a-d/docs/USER-STORIES.md · REQUIREMENTS.md (FR และ BR G1–G12 · R1–R4 พร้อมค่าขอบ) · DESIGN.md (หัวข้อ ข้อกำหนดของเว็บเพื่อการตรวจ: บัญชี · API ทดสอบ · data-testid · data-* · V1–V17) · TEST-DATA.md
- C:/Program Files/Git/workspace/cwn-a-d/spec/10_coolercheck.md หัวข้อ 5 (กติกาและตารางค่าขอบ) และหัวข้อ 9 (Test Case ขั้นต่ำ)
- C:/Program Files/Git/workspace/cwn-a-d/spec/README.md หัวข้อ กติกากลาง · ระยะ D · เกณฑ์คะแนน D2a–D2d และ D4a (GIF ≤ 20 วินาทีต่อ Test Case)
- C:/Program Files/Git/workspace/cwn-a-d/test/CHARTERS.md และ C:/Program Files/Git/workspace/cwn-a-d/test/EXPLORATION.md (ผลสำรวจเว็บจริง · หัวข้อ สิ่งที่ส่งต่อให้ Test Plan)
เขียน C:/Program Files/Git/workspace/cwn-a-d/test/TEST-PLAN.md (ภาษาไทย) ให้มี:
1. ขอบเขต · สภาพแวดล้อม (โหมดจำลอง http://127.0.0.1:3430 · AI_MODE=mock · BUG_MODE=0 · reset ด้วย POST /api/test/reset ก่อนทุก Test Case · บัญชีทดสอบ) · ข้อมูลทดสอบ (ชื่อไฟล์จำลองตาม TEST-DATA.md)
2. ตาราง Test Case อย่างน้อย 40 ข้อ (ขั้นต่ำของเกณฑ์คือ 30) แต่ละแถวขึ้นต้น `| TC-` คอลัมน์: รหัส · ชื่อ · อ้างอิง (FR/BR/US) · ระดับ (Must/Should) · ขั้นตอน (ทำผ่านหน้าเว็บด้วย data-testid · ใช้ API ทดสอบได้เฉพาะการเตรียมข้อมูล) · ข้อมูล · ผลที่คาด (ตรวจได้ด้วย data-testid หรือ data-* หรือ HTTP status)
   - ต้องมี Test Case ขั้นต่ำของหัวข้อ 9 ในไฟล์โจทย์ **ครบทุกข้อ ใช้รหัสเดิมตรงตัว** และผลที่คาดตรงตารางในโจทย์
   - Test Case ของกติกากลาง G1–G12 ทุกข้อที่มีค่าขอบให้ครบ 3 จุด (เช่น G1 0/30/31 · G2 5,242,880/5,242,881/ไม่ใช่ภาพ · G3 5/6 · G6 200/201 + Retry-After · G8 9/10/11 ตัวอักษรใช้ข้อความภาษาอังกฤษ · G10 ต่ำกว่า/เท่ากับ/สูงกว่าเกณฑ์ 0.1)
   - ทุก Test Case ทำซ้ำได้และให้ผลแน่นอนในโหมดจำลอง และส่วนที่ทำผ่านเบราว์เซอร์ใช้เวลาไม่เกิน 15 วินาที (เพื่อให้ GIF ≤ 20 วินาที) · งานเตรียมข้อมูลที่ยาว (เช่นคิว 200 รายการของ G6) ทำผ่าน API ก่อนเริ่มบันทึก
3. ตาราง Traceability: ทุก FR ใน REQUIREMENTS.md และทุก BR (G1–G12 · R1–R4) → รหัส Test Case อย่างน้อย 1 ข้อ · และ User Story ที่เป็น Must → Test Case
4. Exit Criteria เป็นเงื่อนไขตัวเลขอย่างน้อย 2 ข้อ (เช่น ร้อยละของ Test Case ระดับ Must ที่ผ่าน · จำนวนข้อบกพร่องรุนแรงสูงที่ยังเปิด · เวลาประมวลผลชุด 30 รายการ)
5. ตารางนับ: จำนวน Test Case ทั้งหมด · ระดับ Must · Should (นับจากแถว `| TC-` จริง)
เมื่อแก้ตามผลตรวจ ให้แก้ในไฟล์เดิมและเพิ่มหัวข้อ "ประวัติการแก้" ท้ายไฟล์: รอบ · ข้อที่ผู้ตรวจแจ้ง · ระดับ · แก้อย่างไร
เมื่อเสร็จ ตอบสั้น ๆ 1–2 บรรทัด: path ที่เขียน · จำนวน Test Case
~~~~

#### D3FIX · รัน `cwn-a-d3fix-20261215-134800`

`{"id": "D3FIX", "depends_on": [], "difficulty": 2, "timeout": 1200, "type": "review", "worker": "yolo", "reviewer": "cyolo", "max_rounds": 1, "review_difficulty": 1}`

เกณฑ์ของผู้ตรวจ (`criteria`):

~~~~text
ผู้ตรวจไขว้รอบยืนยัน · เปิด /workspace/cwn-a-d/test/TEST-PLAN.md เฉพาะแถว TC-G5-5 · TC-ART-1 · ตาราง Traceability แถว FR-14 และ US-17 · หัวข้อสภาพแวดล้อม และหัวข้อประวัติการแก้ · เทียบกับ /workspace/cwn-a-d/docs/REQUIREMENTS.md แถว G5 · FR-14 · NFR-07
ตรวจเฉพาะ 3 ข้อนี้ว่าแก้แล้วหรือยัง:
1. (สูง) TC-G5-5: ตอนนี้ใช้ MOCK_DELAY_MS=59800 แล้วอ้างว่าแทนเส้น 60 วินาที · แก้เป็น MOCK_DELAY_MS=60000 ตรงตัว และผลที่คาดตาม docs/REQUIREMENTS.md แถว G5 (ตอบครบที่ 60 → สำเร็จ · data-attempts=1) · ลบเหตุผลเรื่อง 59.8 วินาทีออก · ถ้าเว็บหมดเวลาที่ 60 วินาทีพอดี นั่นคือเว็บผิดที่ D4 ต้องรายงาน ไม่ใช่เหตุให้เลื่อนข้อมูลทดสอบ
2. (สูง) TC-ART-1: ทำซ้ำในโหมดจำลองไม่ได้ · แก้ให้เงื่อนไขก่อนเริ่มชัดว่ารันหลังจบระยะ M กับไฟล์ที่ commit แล้วใน hw/results/train/ (train-config.json · model-card.json · split.json) ซึ่ง sha256 ถูกล็อกใน evidence/live/heartbeat.jsonl จึงได้ผลเดิมทุกครั้ง · ผลที่คาดเป็นตัวเลขตาม REQUIREMENTS FR-14 และ NFR-07 · ระบุในหัวข้อสภาพแวดล้อมว่าเป็น Test Case เดียวที่ตรวจไฟล์ใน repository แทนเว็บโหมดจำลอง และรันเมื่อใด
3. (กลาง) Traceability FR-14 / US-17: ให้สอดคล้องกับข้อ 2
ไม่ต้องตรวจส่วนอื่นของแผน · อนุมัติเมื่อทั้ง 3 ข้อแก้แล้ว · ถ้ายังไม่ผ่านให้บอกข้อที่ค้างพร้อมระดับและวิธีแก้
~~~~

~~~~text
คุณคือผู้เขียน Test Plan เดิม · แก้ไฟล์ /workspace/cwn-a-d/test/TEST-PLAN.md ไฟล์เดียว ตามผลตรวจไขว้รอบ 2 ที่ยังค้าง 3 ข้อ:
1. (สูง) TC-G5-5: ตอนนี้ใช้ MOCK_DELAY_MS=59800 แล้วอ้างว่าแทนเส้น 60 วินาที · แก้เป็น MOCK_DELAY_MS=60000 ตรงตัว และผลที่คาดตาม docs/REQUIREMENTS.md แถว G5 (ตอบครบที่ 60 → สำเร็จ · data-attempts=1) · ลบเหตุผลเรื่อง 59.8 วินาทีออก · ถ้าเว็บหมดเวลาที่ 60 วินาทีพอดี นั่นคือเว็บผิดที่ D4 ต้องรายงาน ไม่ใช่เหตุให้เลื่อนข้อมูลทดสอบ
2. (สูง) TC-ART-1: ทำซ้ำในโหมดจำลองไม่ได้ · แก้ให้เงื่อนไขก่อนเริ่มชัดว่ารันหลังจบระยะ M กับไฟล์ที่ commit แล้วใน hw/results/train/ (train-config.json · model-card.json · split.json) ซึ่ง sha256 ถูกล็อกใน evidence/live/heartbeat.jsonl จึงได้ผลเดิมทุกครั้ง · ผลที่คาดเป็นตัวเลขตาม REQUIREMENTS FR-14 และ NFR-07 · ระบุในหัวข้อสภาพแวดล้อมว่าเป็น Test Case เดียวที่ตรวจไฟล์ใน repository แทนเว็บโหมดจำลอง และรันเมื่อใด
3. (กลาง) Traceability FR-14 / US-17: ให้สอดคล้องกับข้อ 2
อ่านประกอบ: /workspace/cwn-a-d/docs/REQUIREMENTS.md (แถว G5 · FR-14 · NFR-07) · /workspace/cwn-a-d/docs/TEST-DATA.md (แถว Dataset)
เพิ่มแถวในหัวข้อ "ประวัติการแก้" ท้ายไฟล์ (รอบ 3) ให้ครบทั้ง 3 ข้อ · ปรับตารางนับถ้าจำนวนเปลี่ยน · ห้ามแก้ส่วนอื่น · ห้ามเขียนไฟล์อื่นหรือทำสำเนาที่อื่น
เมื่อเสร็จ ตอบ 1–2 บรรทัด: แก้อะไร · จำนวน Test Case
~~~~

### D4 · D5 · Playwright ทุก Test Case และล่าบั๊กแบบไม่เปิด `BUGS-SECRET.md` (sub-agent)

Claude Code (Claude Opus 5.5) ส่งงานให้ sub-agent 1 ตัว (`general-purpose`) · พรอมต์ที่ส่ง:

~~~~text
Read your full brief first: <scratchpad>\brief_d45_a.md — it is your only instruction set (system under test, black-box file rule, D4 and D5 steps, what to report). Follow it exactly.

Context you need beyond the brief:
- The stack is already running as compose project `cwn-a-e2e` with `C:/src/cwn-track-a/hw/app/.env` present (copied from .env.example). You may reuse it; you still own shutting it down at the end exactly as the brief says.
- This is Windows with Git Bash: use `MSYS_NO_PATHCONV=1` before `docker exec` commands that contain /paths; Python is `python` (use `python -X utf8` for scripts that print Thai).
- Memory on this PC is tight (about 5 GB free): run Playwright with workers 1 and close browsers between runs.
- The plan is long (80 Test Cases; some need 60–190 s of setup and G6 needs 200 queued items). Budget for that; do not cut Test Cases. If a Test Case cannot be automated as written, classify it honestly (แผนผิด or สคริปต์ผิด) instead of dropping it.
- Do not commit, push, or edit anything outside C:/src/cwn-track-a/hw/test/** and C:/src/cwn-track-a/hw/evidence/gif/** (plus the temporary .env edits for DELAY that you must restore).
~~~~

ไฟล์คำสั่งที่พรอมต์อ้างถึง:

~~~~markdown
You are doing phases D4 and D5 of a graded homework for ONE web system, on this Windows machine (Git Bash + PowerShell, Docker Desktop, Node, Python, ffmpeg and `playwright-cli` installed; Playwright browsers in %LOCALAPPDATA%\ms-playwright). Work directly; do not spawn agents.

## System under test
- Repo: C:/src/cwn-track-a · web system in C:/src/cwn-track-a/hw/app (Next.js + PostgreSQL + NGINX + 2 mock AI services, docker compose).
- Start: `cd C:/src/cwn-track-a/hw/app && cp .env.example .env && docker compose -p cwn-a-e2e up -d --build` then wait for `GET http://127.0.0.1:3430/api/health` = 200. Stop at the end: `docker compose -p cwn-a-e2e down -v` and delete `.env` and `logs/*.log`.
- Test API (header `X-Test-Key: hw-test-key`): `POST /api/test/reset` (clears data, keeps users), `POST /api/test/dispatcher {"paused":true|false}`. Accounts: staff1 · staff2 · reviewer1 · admin1, password `Hw-test-pass`.
- `docker compose -p cwn-a-e2e stop mock-ai-1` is allowed when a Test Case needs it (start it again after).

## Black-box rule (graded: the bug hunt must be honest)
You may read ONLY: C:/src/cwn-track-a/hw/test/** · C:/src/cwn-track-a/hw/docs/USER-STORIES.md · REQUIREMENTS.md · DESIGN.md · TEST-DATA.md · C:/src/cwn-track-a/hw/app/docker-compose.yml · C:/src/cwn-track-a/hw/app/.env.example · the README at C:/src/Teaching_CWN2026/05_Final_Homework/README.md (sections: ระยะ D, เกณฑ์คะแนน D, เพดานขนาดไฟล์).
Do NOT open or grep anything else: in particular never read hw/docs/BUGS-SECRET.md, hw/app/web/** source, hw/app/TEST.md, hw/app/scripts/**, hw/results/** (except hw/results/train/ for TC-ART-1), hw/agent-team/**, hw/plan/**. If you are unsure whether a file is allowed, it is not.

## D4 · Playwright for every Test Case
1. Read C:/src/cwn-track-a/hw/test/TEST-PLAN.md. Every row starting `| TC-` is one Test Case.
2. Create C:/src/cwn-track-a/hw/test/e2e/ : package.json (@playwright/test, pin a version whose chromium matches the installed browsers or run `npx playwright install chromium`), playwright.config.ts (baseURL http://127.0.0.1:3430 · workers 1 · retries 0 · video 'on' · viewport 1280x720 as the plan says (GIFs are scaled to 960 px wide) · reporter list + json to e2e/results.json), one or more spec files. One `test()` per Test Case, title starts with the TC id (e.g. `TC-R1-1 ...`). `beforeEach` resets through the test API. Long data setup (e.g. 200 queued items) goes through the API before the browser part. Assertions use data-testid / data-* / HTTP status exactly as the plan says.
   - `DELAY(ms)` in the plan: always use the compose project name: edit MOCK_DELAY_MS in C:/src/cwn-track-a/hw/app/.env, `docker compose -p cwn-a-e2e up -d --force-recreate mock-ai-0 mock-ai-1`, wait for health, and restore 200 the same way right after the Test Case.
   - TC-ART-1 checks files in C:/src/cwn-track-a/hw/results/train/ that only exist after the GPU phase M (not yet run). Write the test so it reads those files when they exist; until then it must be skipped with the annotation 'รอระยะ M' (not counted as pass or fail). Record it in the report as ยังไม่รัน · รอระยะ M (no GIF yet).
3. Run the whole suite with BUG_MODE=0. A failure is classified as exactly one of: เว็บผิด (web is wrong vs the docs) · แผนผิด (the plan's expectation contradicts the docs) · สคริปต์ผิด (your script). Fix script bugs and re-run; never weaken an assertion to get green. Plan mistakes: do not edit TEST-PLAN.md, record them.
4. Convert each test's video to C:/src/cwn-track-a/hw/evidence/gif/<TC-id>.gif: GIF 10 fps, width 960 px, length ≤ 20 s, size ≤ 3 MB (ffmpeg palettegen/paletteuse; trim or lower colours if over). Every Test Case must have its GIF. Total of all GIFs ≤ 90 MB.
5. Write C:/src/cwn-track-a/hw/test/TEST-REPORT.md (Thai): date, environment, counts (total/pass/fail), one row per Test Case: id · result · GIF path · failure class + one-line reason for each failure. Generate the table from e2e/results.json with a small script you save in e2e/ (so the numbers are not hand-typed). Exit Criteria from TEST-PLAN.md: state met / not met with the numbers.

## D5 · Bug hunt
1. Restart only the web service with BUG_MODE=1: `BUG_MODE=1 docker compose -p cwn-a-e2e up -d web`, confirm with `docker compose -p cwn-a-e2e exec -T web printenv BUG_MODE` = 1.
2. Run the same suite unchanged (no videos needed: `--config` override or env to turn video off is fine). Save the JSON report and console output to C:/src/cwn-track-a/hw/test/evidence/bughunt/ (results.json + run.txt).
3. Write C:/src/cwn-track-a/hw/test/BUG-HUNT.md (Thai): which Test Cases failed only under BUG_MODE=1 (compare with the BUG_MODE=0 run), which business rule each failure points to, and your conclusion "จับได้ N ข้อจาก 3" with the TC ids. State plainly that BUGS-SECRET.md was not opened. For any rule you think you could not catch, say why and which Test Case should be added.
4. Restore BUG_MODE=0 (`docker compose -p cwn-a-e2e up -d web`) before shutting down.

## Report back (short)
Counts for BUG_MODE=0 (pass/fail by class) and BUG_MODE=1 (failing TC ids, your N of 3), GIF count and largest GIF size, and any plan mistakes you found. Do not commit; the caller commits.
~~~~

## ระยะ M · C · E (เซสชันหลัก)

Claude Code (Claude Opus 5.5) ทำระยะ M · C · E ในเซสชันหลักตามพรอมต์ของผู้ใช้ด้านล่าง (ข้อความเต็ม · เวลา UTC จาก transcript) · ขั้นย่อยบนเครื่องเช่าทำตามแผนใน repository นี้ ไม่ได้มีพรอมต์แยกต่อขั้น · คำตอบของ AI อยู่ใน `results/answers/M1-M4.md` · `C1-C5.md` · `E1-E3.md`

### ก่อนเช่าเครื่อง (ใช้ร่วมกันทั้ง 2 ข้อ: ลงชื่อเข้า Vast · ตรวจการเบลอสำหรับวิดีโอย้อนตรวจ · ขั้นที่เหลือ · ทำไม M4 ต้องดูด้วยตา)

#### 2026-12-18 06:28:43 UTC · พรอมต์ของผู้ใช้

~~~~text
ทำข้อ 2 ก่อน ต้องทำอะไรบ้าง
~~~~

#### 2026-12-18 06:37:02 UTC · พรอมต์ของผู้ใช้

~~~~text
เปิดเวปให้ผมเลย เดี๋ยว Login ให้
~~~~

#### 2026-12-18 06:38:16 UTC · พรอมต์ของผู้ใช้

~~~~text
login แล้ว ทำต่อเลย
~~~~

#### 2026-12-18 06:40:52 UTC · พรอมต์ของผู้ใช้

~~~~text
ทำไมต้องให้ผมดูเองนะ ตรวจให่เลยไม่ได้หรอ
~~~~

#### 2026-12-18 06:47:30 UTC · พรอมต์ของผู้ใช้

~~~~text
หรือจริงๆต้องทำหลังจากเติมเครดิต และเช้า gpu แล้ว
~~~~

#### 2026-12-18 06:49:18 UTC · พรอมต์ของผู้ใช้

~~~~text
เหลือ step อะไรอีกบ้าง แล้วนอกจากเติมเครดิต แล้วยังต้องรออะไรเพิ่มอีกบ้าง
~~~~

#### 2026-12-18 06:50:53 UTC · พรอมต์ของผู้ใช้

~~~~text
แปลหน่อย
~~~~

#### 2026-12-18 06:53:58 UTC · พรอมต์ของผู้ใช้

~~~~text
ทำไม M4 ถึงดูให้ผมไม่ได้
~~~~

### M1–M4 · เทรน · วัดผล · เทียบ Baseline

#### 2026-12-19 17:23:14 UTC · พรอมต์ของผู้ใช้

~~~~text
เติมเครดิตแล้ว รัน probe อีกรอบเลย และอาจารย์เลื่อนส่งเป็นวันพุธที่ 23 แทน เพราะเติมเครดิตมาให้ช้า และ 3$ พอใช้ไหม
~~~~

#### 2026-12-19 17:31:58 UTC · พรอมต์ของผู้ใช้

~~~~text
หรือไปใช้ https://modal.com/pricing เพราะมันฟรี 30$ เดือนแรก
~~~~

#### 2026-12-19 17:36:31 UTC · พรอมต์ของผู้ใช้

~~~~text
งั้นใช้ vast เหมือนเดิม เช่าเครื่อง 3090 ข้อ 10 เลย ผมต้องทำอะไรต่อไหม
~~~~

#### 2026-12-19 19:17:30 UTC · พรอมต์ของผู้ใช้

~~~~text
<pasted_content id="e07e">
[{"id":"0e857d35","true":{"cola":6,"fanta":6,"sprite":6},"true_status":"WARN","model_status":"OK","cause":"กรอบหลอก/นับซ้ำ","note":"sprite 6"},{"id":"b00d0c32","true":{"cola":3,"fanta":4,"sprite":3},"true_status":"WARN","model_status":"WARN","cause":"กรอบหลอก/นับซ้ำ","note":"sprite 3"},{"id":"66ec620d","true":{"cola":6,"fanta":6,"sprite":6},"true_status":"WARN","model_status":"OK","cause":"กรอบหลอก/นับซ้ำ","note":"sprite 6"},{"id":"49512bbb","true":{"cola":4,"fanta":4,"sprite":4},"true_status":"WARN","model_status":"WARN","cause":"ตกหล่น: แสงสะท้อน/มืด/เบลอ","note":"fanta 4, sprite 4"},{"id":"8966cfcd","true":{"cola":6,"fanta":6,"sprite":6},"true_status":"WARN","model_status":"WARN","cause":"กรอบหลอก/นับซ้ำ","note":"cola 6"},{"id":"09e6251c","true":{"cola":6,"fanta":6,"sprite":6},"true_status":"WARN","model_status":"WARN","cause":"","note":""},{"id":"f450b6a9","true":{"cola":3,"fanta":3,"sprite":3},"true_status":"ALERT","model_status":"ALERT","cause":"","note":""},{"id":"e4b4be9a","true":{"cola":3,"fanta":3,"sprite":3},"true_status":"ALERT","model_status":"ALERT","cause":"","note":""},{"id":"c2462807","true":{"cola":3,"fanta":3,"sprite":3},"true_status":"ALERT","model_status":"ALERT","cause":"","note":""},{"id":"bba3adf3","true":{"cola":4,"fanta":5,"sprite":4},"true_status":"WARN","model_status":"WARN","cause":"","note":""},{"id":"b90114c1","true":{"cola":4,"fanta":5,"sprite":4},"true_status":"WARN","model_status":"WARN","cause":"กรอบหลอก/นับซ้ำ","note":"cola 4"},{"id":"4338db29","true":{"cola":4,"fanta":4,"sprite":4},"true_status":"WARN","model_status":"WARN","cause":"กรอบหลอก/นับซ้ำ","note":"cola 4, sprite 4"},{"id":"5b65fa4e","true":{"cola":4,"fanta":4,"sprite":4},"true_status":"WARN","model_status":"WARN","cause":"","note":""},{"id":"f3cf367b","true":{"cola":4,"fanta":4,"sprite":4},"true_status":"WARN","model_status":"WARN","cause":"ตกหล่น: แสงสะท้อน/มืด/เบลอ","note":"cola 4"},{"id":"45e4b745","true":{"cola":4,"fanta":4,"sprite":4},"true_status":"WARN","model_status":"WARN","cause":"ตกหล่น: กระป๋องถูกบัง/ซ้อนกัน","note":"cola 4, fanta 4"},{"id":"21db3363","true":{"cola":4,"fanta":4,"sprite":4},"true_status":"WARN","model_status":"WARN","cause":"ตกหล่น: กระป๋องถูกบัง/ซ้อนกัน","note":"fanta 4"},{"id":"fa3d1f32","true":{"cola":3,"fanta":3,"sprite":3},"true_status":"ALERT","model_status":"WARN","cause":"ตกหล่น: กระป๋องถูกบัง/ซ้อนกัน","note":"cola 3"},{"id":"340eb894","true":{"cola":3,"fanta":3,"sprite":3},"true_status":"ALERT","model_status":"ALERT","cause":"","note":""},{"id":"73ed6493","true":{"cola":5,"fanta":6,"sprite":6},"true_status":"WARN","model_status":"WARN","cause":"กรอบหลอก/นับซ้ำ","note":"cola 5, sprite 6"},{"id":"ad569a79","true":{"cola":6,"fanta":6,"sprite":6},"true_status":"WARN","model_status":"WARN","cause":"ตกหล่น: แสงสะท้อน/มืด/เบลอ","note":"cola 6, fanta 6"}]
</pasted_content id="e07e">
~~~~

### C1–C5 · Deploy · Serving · Failover

ระยะ C ทำในรอบเช่าเครื่องเดียวกับระยะ M ตามพรอมต์ 2026-12-19 17:36 (`งั้นใช้ vast เหมือนเดิม เช่าเครื่อง 3090 ข้อ 10 เลย`) · คำตอบของรอบนั้นอยู่ใน `M1-M4.md`

### E1–E3 · ปิดงาน · ตรวจก่อนส่ง · ส่งมอบ

#### 2026-12-20 15:34:48 UTC · พรอมต์ของผู้ใช้

~~~~text
1. ทำตามที่แนะนำเลย
2. ไม่เป็นไร มีเกินได้ แค่อย่าขาด
3. ได้ ทำรวดเดียวก่อนส่งก็ได้
- Export vast_billing.csv ได้เลย
- ก่อนทำข้อ 8 ให้ fable มาตรวจข้อ 10 แล้วให้คะแนนหน่อย แล้วมีอะไรที่เราสามารถแก้ตามได้ไหม ข้อ 8 จะได้ติดปัญหาน้อยลง
~~~~

#### 2026-12-20 15:48:38 UTC · พรอมต์ที่ Claude Code ส่งให้ sub-agent (model `fable` · Fable grades item 10 repo)

~~~~text
You are grading a final-homework submission the way the instructor's grader would, then telling the examinee what they can still fix. Work read-only. Write prose in English; quote Thai only when you cite it.

## The submission
Item 10 "CoolerCheck" (track A: YOLO11s object detection on a drinks cooler + a Next.js web app + NGINX serving on 2 rented GPUs). Deadline 2026-12-23. Today is 2026-12-20.
- Repo: `C:\src\cwn-track-a`, branch `main` at HEAD `c5e5799`. It is ahead of `origin/main` on purpose: main is pushed only near the deadline, so grade the local HEAD.
- Evidence branch: `origin/evidence-live` (already fetched, tip `a154443`). There is also a closing commit `10de156` that has not been pushed yet. It is in the worktree `<scratchpad>\ev-a` and adds `evidence/live/instances_empty.txt`, `vast_backcheck.mp4` and `vast_billing.csv`.
- The GPU run finished on 2026-12-19, 17:40 to 19:22Z, on Vast instance 66817048 (2× RTX 3090). The instance is destroyed.
- Run-day logs on our machine: `C:\src\cwn-run-a\` (box-logs/, capture-*.log, e2e-chain*.log, results/ = a copy of the rented machine's `~/hw/results`).
- Status and plan: `C:\src\cwn-final-plan.md`. Section 6 covers the item 10 run, section 10 the GPU-day order, and line ~156 the lessons learned so far.

## Not done yet, by plan (Dec 22–23)
1. Push `10de156` to evidence-live.
2. Delete the GitHub token `hw-evidence-3a`.
3. Write `hw/results/cost.md` from `vast_billing.csv`.
4. Write `DELIVERY.md` (phase E, E3a/E3b).
5. Add the prompts for phases M, C and E to `hw/PROMPTS.md`. It is generated by `make_prompts*.py` in the scratchpad.
6. Tag `hw-final` and create the Release with best.pt and baseline.pt.
7. Push main.

For each of these, score it 0 as it stands now, then say what it needs to get full marks.

## The rules
- `C:\src\Teaching_CWN2026\05_Final_Homework\README.md` is the source of truth. The parts that matter most:
  - lines ~860-900: the repository layout;
  - :902: K1–K15, what hw_checker checks;
  - :922-1030: the 100-point rubric and the deductions;
  - :1031: red flags;
  - :1052: the self-check before submitting;
  - the evidence system, steps 1–7 (~:560-700).
- `C:\src\Teaching_CWN2026\05_Final_Homework\problems\10_coolercheck.md` is the problem statement.

## What I want back
1. **A score row for every rubric row** (A, B, M, C, D, V and E sub-rows, plus deductions). Give:
   - max points;
   - your expected points now;
   - expected points once items 1–7 above are done properly;
   - the evidence: a `file:line`, or a command you ran and what it printed;
   - one line of reasoning.

   Label each deduction **PROVEN** (you ran something or read the exact line that shows it) or **HYPOTHESIS** (say what would confirm it). Where hw_checker recomputes something (K7, K8, K9, K10, K11, K12, K15), recompute it yourself with a short Python script in your scratch dir rather than trusting `summary.json` or the reports.

   V (the instructor's mock-mode test suite V1–V17 in GitHub Actions) cannot be run here. Estimate it from the web code and the D4 Playwright results, and label it HYPOTHESIS.
2. **Totals:** now and projected.
3. **Fixes for item 10 that can still be made before 2026-12-23.** Rank them by points at risk divided by effort. Each needs the concrete change and where to make it. Rules for what counts:
   - Anything that needs the GPU again is not possible; say so.
   - The committed files under `hw/results/` must equal their latest sha256 in `evidence/live/heartbeat.jsonl` (README:620). So a fix that edits a recorded results file is not allowed; flag it if that is the only way.
   - evidence-live may only receive the closing files (README:602).
4. **Lessons for item 8**, which rents its GPU on 2026-12-21. Item 8 is "ReceiptRush", track B: Qwen3-VL-2B + LoRA, repo `C:\src\cwn-track-b`, problem `problems\08_*.md`. List what went wrong or nearly went wrong on the item 10 run, found from the run logs, the audit log rows of phase `gpu-a` in `C:\src\.audit\cwn-final-pre-gpu.tsv`, and the plan's lessons line. Then check whether item 8's code and run order (`C:\src\cwn-track-b\hw\app\ai\*`, plan section 10) still has the same weakness. Give `file:line` in cwn-track-b and the fix.

   Also list any rubric rows where item 10 lost points that item 8 could still protect before its run, e.g. something that must be captured during the run and cannot be backfilled.
5. **Only after you have scored**, open these prior reviews and say which of their items are still open:
   - `C:\src\cwn-review-fable-a.md` (Dec 15, before the GPU run);
   - `C:\src\cwn-grade-pre-gpu.md`.

   Do not read them earlier; I want your score not anchored on theirs.
6. **Finally**, read the audit-log rows of phases `close-a` and `postfix-a` (the last few rows of the TSV). Flag any claim whose evidence pointer does not show what the row says.

Write the full review to `C:\src\cwn-review-fable-a2.md`. Return a compact version as your final message: the score table, the totals, the top fixes, and the item 8 lessons. Keep the file pointers.

## Hard limits (breaking one can cost the examinee the exam)
- **Read-only.** In `C:\src\cwn-track-a`, `C:\src\cwn-track-b` and the `ev-a` worktree:
  - no edits, commits, pushes, checkouts, stashes or worktree changes;
  - no `git fetch`;
  - no network calls of any kind;
  - no docker, no vastai, no `gh`.

  The only files you may create are `C:\src\cwn-review-fable-a2.md` and files under `<scratchpad>\fable-a2\`. Use `git show <rev>:<path>` or `git -C ... log` to read other revisions.
- **Never open or print:** `C:\src\cwn-final.env`, anything under `C:\src\cwn-secrets\`, any `.env` file.
- **Never view image or video content** (Read on a .jpg/.png/.gif/.mp4, or frame extraction) from:
  - `C:\src\cwn-t0\` (the hidden eval set);
  - `C:\src\cwn-run-a\m4\`;
  - `hw/evidence/gif/gpu-e2e.gif`;
  - `evidence/live/timelapse/frames/eval_*`.

  These can show hidden-set images. Hashing or listing those files is fine. Train timelapse frames, TC-*.gif, gpu-load.gif and gpu-failover.gif are fine to view.
- You may read `hw/docs/BUGS-SECRET.md` to grade D5. Do not suggest any change to `hw/test/BUG-HUNT.md` that uses its content, because D5 must stay blind.
- Do not modify `recorder.py`. The split rule: never use the official test split.
~~~~

#### 2026-12-21 03:53:10 UTC · พรอมต์ของผู้ใช้

~~~~text
ทำเลย ปิดงานข้อ 10 ได้เลยไหมก่อนทำข้อ 8 หรือต้องรออะไรอีก
~~~~

#### 2026-12-21 08:57:48 UTC · พรอมต์ที่ Claude Code ส่งให้ sub-agent (model `fable` · Fable grades item 10 submission)

~~~~text
You are grading a student's final-homework submission, read-only, as a strict instructor would. Output a score sheet and the points lost. Today is Mon 2026-12-21 ~09:00Z; deadline Wed 2026-12-23 (the instructor extended it from 20 Dec; README still shows the old date, ignore that).

## What is being graded
- Course README with the full rubric (100 points per item): `C:\src\Teaching_CWN2026\05_Final_Homework\README.md` (rubric table "เกณฑ์คะแนน"; hw_checker K1–K15 around line 902). Read the rubric yourself.
- Problem file for item 10 "CoolerCheck", track A (YOLO11s): `C:\src\Teaching_CWN2026\05_Final_Homework\problems\10_coolercheck.md`.
- Student repo: `C:\src\cwn-track-a` (git). Grade local `main` at commit `182ece9` (use `git show 182ece9:<path>` if the working tree moves: another session is adding PROMPTS.md phases M/C/E, results/answers/M*/C*/E*.md, submission.json `hw_final_commit`, tag `hw-final`, a push and a Release with best.pt/baseline.pt in parallel — treat those as about to be done and score them as done, but flag anything in the rubric that depends on them). Work is under `hw/`.
- Evidence branch (pushed, closed): `origin/evidence-live` at `10de156` (`git -C C:\src\cwn-track-a show origin/evidence-live:<path>`): heartbeat.jsonl, timelapse, vast_instance_start/end.json, instances_empty.txt, vast_backcheck.mp4, vast_billing.csv.
- The GPU machine is destroyed; nothing GPU-side can be re-run.

## Hard rules
- Read-only: do not edit, commit, push, tag, or create files; no `docker`, `vastai`, `gh`, or anything that starts services. `git fetch` is fine.
- Do NOT open/view any image or video that may contain hidden-set images: anything under `C:\src\cwn-t0\`, `C:\src\cwn-run-a\`, `hw/evidence/gif/gpu-*.gif`, timelapse frames/mp4. Text/JSON/CSV/MD are fine. Never send repo content to any external service.
- Do not read `C:\src\cwn-final.env` or `C:\src\cwn-secrets\`; never print key/token values.
- The hidden answer key is not available; estimate hidden-set rows (C2b/C2c/M4b via K9) from repo evidence (e.g. COMPARE.md eye-check section, agreement between baseline and trained predictions) and say it is an estimate.

## Produce (under ~1,200 words)
1. Hard fails / integrity flags first (K1–K15 FAIL conditions, secrets or personal paths in committed files, phase/timing problems), with evidence.
2. Score table: every rubric code → max · estimate · PASS/RISK/FAIL · evidence (file:line or the command + output). Recompute what you can (metrics from val_predictions.jsonl, summary.json from loadgen_raw.jsonl, request_id joins against nginx_access.log, cost.md vs vast_billing.csv rows, results/ sha vs latest heartbeat sha, timelapse chain/K15). Mark recomputed vs read-only.
3. Total as a range, and a list of every point lost or at risk with the reason.
4. Anything still fixable before the deadline without a GPU, by points per effort.
~~~~

#### 2026-12-21 08:55:21 UTC · พรอมต์ของผู้ใช้

~~~~text
รวม 2 ข้อได้ กี่คะแนน แล้วโดนหักตรงไหนบ้าง
ส่วน 3 ข้อนี้ทำได้เลย
- push main ทั้ง 2 repo, ติด tag hw-final และสร้าง Release ข้อ 8 แนบ adapter.tar.gz
- PROMPTS.md ระยะ M/C/E และคำตอบของทั้ง 2 ข้อ
- ยืนยันวิธีกรอก hw_final_commit (แบบเดียวกับข้อ 10)
ข้อนี้ให้ดูอะไร
- ดูด้วยตา: vast_backcheck.mp4 และภาพ timelapse 3 ภาพ เทียบ loss และ util กับล็อก
~~~~
