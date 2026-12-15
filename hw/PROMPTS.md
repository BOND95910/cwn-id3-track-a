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
