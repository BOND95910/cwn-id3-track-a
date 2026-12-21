# PLAN-REVIEW · ตรวจไขว้ Test Plan (D3) · CoolerCheck ข้อ 10

## ผู้เขียนและผู้ตรวจ (ตรงกับ `hw/test/agent-team/*/ledger.jsonl` ของ 2 run ข้างล่าง · ไม่ใช่ `hw/agent-team/ledger.jsonl` ซึ่งเป็นของระยะ B)

| บทบาท | บัญชี | CLI | ค่าย | โมเดล | แถวใน ledger |
| --- | --- | --- | --- | --- | --- |
| ผู้เขียน Test Plan | `yolo1` | `claude` (Claude Code) | Anthropic | `opus` (รอบ 1–2) · `sonnet` (รอบ 3) | `D2#w1` · `D2#w2` · `D3FIX#w1` |
| ผู้ตรวจไขว้ | `cyolo1` | `codex` (Codex CLI) | OpenAI | `gpt-6-luna` | `D2#r1` · `D2#r2` · `D3FIX#r1` |

- รันด้วย `agent-team` (`team.py run`) แบบ node `type: review` (worker = yolo · reviewer = cyolo)
- หลักฐาน: [`hw/test/agent-team/cwn-a-d23-20261215-133229/ledger.jsonl`](agent-team/cwn-a-d23-20261215-133229/ledger.jsonl) (รอบ 1–2) และ [`hw/test/agent-team/cwn-a-d3fix-20261215-134800/ledger.jsonl`](agent-team/cwn-a-d3fix-20261215-134800/ledger.jsonl) (รอบ 3) · ผลตรวจฉบับเต็มอยู่ใน `out/*.review.md` · คำตอบผู้เขียนอยู่ใน `out/*.work.md`
- workspace ของทั้ง 2 run มีเฉพาะ `docs/` (ไม่มี `BUGS-SECRET.md`) · `spec/` · `test/CHARTERS.md` · `test/EXPLORATION.md` · ไม่มีโค้ดเว็บ

## ข้อที่ผู้ตรวจแจ้งและผลการแก้

ก่อนแก้ทุกข้อ ผู้สอบตรวจว่าค่าที่ผู้ตรวจอ้างมีอยู่ในเอกสารจริง: `docs/REQUIREMENTS.md` แถว G5 มี "ตอบครบที่ 59 → สำเร็จ · 60 → สำเร็จ · 61 → ไม่สำเร็จ" และแถว G6 มี "208 → 60 · 209 → 120 · 216 → 120 · 217 → 180"

| รอบ | ข้อ | ระดับ | ปัญหาที่ผู้ตรวจแจ้ง | การแก้ (ผู้เขียน) | ผลการแก้ |
| --- | --- | --- | --- | --- | --- |
| 1 | R1-1 | สูง | G5 เส้นเวลา 59/60/61 วินาทีไม่มี Test Case (แผนส่งไปตรวจด้วย unit test) | `D2#w2` เพิ่ม TC-G5-4 · TC-G5-5 · TC-G5-6 (ตั้ง `MOCK_DELAY_MS` ก่อนเริ่มบันทึก) | ผู้ตรวจรอบ 2 ยังติดที่ TC-G5-5 (ดู R2-1) · TC-G5-4 และ TC-G5-6 ไม่ถูกแจ้งซ้ำ |
| 1 | R1-2 | สูง | สูตร `Retry-After` ขาดจุด P + n = 216 (ต้องได้ 120) | `D2#w2` เพิ่ม 216 → 120 ใน TC-G6-5 (208 · 209 · 216 · 217) และยกเป็น Must | ปิด · ผู้ตรวจรอบ 2 ไม่แจ้งซ้ำ |
| 2 | R2-1 | สูง | TC-G5-5 ใช้ `MOCK_DELAY_MS=59800` แล้วอ้างว่าแทนเส้น 60 วินาที | `D3FIX#w1` เปลี่ยนเป็น `60000` ตรงตัว · ผลที่คาด `OK` `data-attempts=1` ตาม REQUIREMENTS G5 · ถ้าเว็บหมดเวลาที่ 60 วินาทีพอดีให้ D4 รายงานเป็นเว็บผิด | ปิด · `D3FIX#r1` **APPROVED** |
| 2 | R2-2 | สูง | TC-ART-1 ตรวจไฟล์ผลเทรน ทำซ้ำในโหมดจำลองไม่ได้ | `D3FIX#w1` กำหนดให้รันหลังจบระยะ M กับไฟล์ที่ commit แล้วใน `hw/results/train/` (sha256 ล็อกใน `evidence/live/heartbeat.jsonl` จึงได้ผลเดิมทุกครั้ง) · ผลที่คาดเป็นตัวเลขตาม FR-14 และ NFR-07 · ระบุในหัวข้อ 1.2 ว่าเป็นข้อยกเว้นข้อเดียว | ปิด · `D3FIX#r1` **APPROVED** |
| 2 | R2-3 | กลาง | Traceability FR-14 / US-17 ผูกกับ TC-ART-1 ที่ยังทำซ้ำไม่ได้ | `D3FIX#w1` ปรับแถว FR-14 และ US-17 ให้ตรงกับข้อ R2-2 | ปิด · `D3FIX#r1` **APPROVED** |

ผลสุดท้าย: ข้อรุนแรงสูง 4 ข้อ ปิดครบ 4 · ข้อกลาง 1 ข้อ ปิด · Test Plan มี 80 Test Case (Must 66 · Should 14) · ประวัติการแก้ทุกรอบอยู่ท้าย `TEST-PLAN.md` หัวข้อ 6

## หมายเหตุ

- run แรก (`D2`) ตั้ง `max_rounds=2` จึงจบโดยยังไม่ได้ APPROVED (`state.json` = `bad_output`) · ผู้สอบจึงเปิด run ที่ 2 (`D3FIX`) ให้ผู้เขียนคนเดิมแก้เฉพาะ 3 ข้อที่ค้าง และให้ผู้ตรวจคนเดิมยืนยันเฉพาะ 3 ข้อนั้น
- ข้อผิดพลาดของผู้สอบใน run แรก: สร้าง `graph.json` จาก Git Bash ทำให้พาธ `/workspace/cwn-a-d` ถูกแปลงเป็น `C:/Program Files/Git/workspace/cwn-a-d` ทั้งใน prompt และ `cwd` · ผู้เขียนหาไฟล์จริงที่ `/workspace/cwn-a-d` เจอเอง และเขียน `TEST-PLAN.md` สำเนาที่ 2 ไว้ใต้โฟลเดอร์ชื่อ `C:` ในโฟลเดอร์ run (ตรวจด้วย `cmp` แล้วเหมือนกันทุกไบต์) · โฟลเดอร์ `C:` ไม่ได้ถูกคัดลอกเข้า repository เพราะ Windows สร้างชื่อนี้ไม่ได้ · run ที่ 2 สร้าง `graph.json` ใน container จึงไม่มีปัญหานี้
- Codex CLI ไม่เก็บ session rollout ไว้ (ephemeral) หลักฐานของผู้ตรวจจึงเป็นแถวใน `ledger.jsonl` และไฟล์ `out/*.review.md`
