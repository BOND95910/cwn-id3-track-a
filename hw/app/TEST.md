# TEST.md · CoolerCheck (ข้อ 10 · แทร็ก A) · บล็อก B13 รวมระบบ + smoke test

ป้ายเครื่อง `hw-3a-omhr9x` · nonce `omhr9xwcstrx` · SEED `4201905768` · วันที่รัน 2026-12-15 (Asia/Bangkok)
เครื่องทดสอบ: Docker 29.9.3 · Docker Compose v5.7.0 · Linux (WSL2) · โหมด `AI_MODE=mock`

## สรุปผล

| เกณฑ์เสร็จ | ผล |
|---|---|
| `cp .env.example .env && docker compose up -d --build` | ผ่าน (exit 0 · `docker compose build --no-cache` ผ่านใน 72 วินาที) |
| `GET http://127.0.0.1:3430/api/health` | `200 {"status":"ok"}` 9 วินาทีหลังสั่ง up (เกณฑ์ไม่เกิน 600 วินาที) |
| `npm test` (web) | 43/43 ผ่าน |
| smoke test R1–R4/G7 + urgent/G4 + V1–V16 | 53/53 ผ่าน (`scripts/smoke_test.py --failover`) |
| หยุด `mock-ai-1` แล้วรายการไม่เป็น `ERROR` | ผ่าน: 20/20 ได้ `OK` ใน 3.6 วินาที |
| `logs/nginx_access.log` มี 2 upstream ในรูปแบบ `log_format hw` | ผ่าน: `172.20.0.3:8101` และ `172.20.0.4:8201` · ทุกบรรทัดมี 9 ช่องและลงท้าย `hw-3a-omhr9x` |
| V17 `BUG_MODE=1` ผิดอย่างน้อย 3 กติกา | ผ่าน: R1 (T=20) · R3 (N=3) · G4 (ด่วนติดกัน 5) |
| ปิดระบบด้วย `docker compose down -v` | ทำแล้ว · ลบ `.env` แล้ว (`.env` อยู่ใน `.gitignore`) |

## 1. คำสั่งที่รันจริง (ตามลำดับ)

```bash
cd /workspace/plans/cwn-a-coolercheck/app
(cd web && npm test)                       # 43 passed
(cd web && npx tsc --noEmit)               # ไม่มี error
docker compose down -v; rm -f .env logs/*.log
cp .env.example .env && docker compose up -d --build     # exit 0
curl -s -w '%{http_code}' http://127.0.0.1:3430/api/health   # {"status":"ok"} 200 (+9 s)
python3 scripts/smoke_test.py --failover                 # 53/53 passed · exit 0
docker compose build --no-cache                          # exit 0 · 72 s
BUG_MODE=1 docker compose up -d web && python3 scripts/smoke_test.py --only rules,g4 --expect-bugs   # V17 PASS
docker compose up -d web                                 # กลับเป็น BUG_MODE=0 (printenv BUG_MODE → 0)
docker compose down -v
```

`docker compose ps` หลัง up:
```
db        Up (healthy)
mock-ai-0 Up
mock-ai-1 Up
nginx     Up
web       Up (healthy)
```
log ของ web ตอนบูต: `{"boot":"migrate+seed ok","attempt":1}` · `[dispatcher] start mode=mock target=http://nginx:8080 workers=4`

## 2. ผล smoke test (`scripts/smoke_test.py --failover`, รอบสุดท้ายบนระบบที่สร้างใหม่)

ไฟล์จำลองเป็น JPEG เล็ก (mock ไม่ดูเนื้อภาพ) ชื่อไฟล์ตาม TEST-DATA.md §2–§3: 20 test case + `a5_f3_s1.jpg` (G7 เสริม) + `cooler.jpg` (ค่าตั้งต้น `a8_f8_s8`)

```
== v1 ==
[PASS] V1 GET /api/health 200 {status:ok} · 200 b'{"status":"ok"}'
[PASS] V1 login staff1 · 200
[PASS] V1 login staff2 · 200
[PASS] V1 login reviewer1 · 200
[PASS] V1 login admin1 · 200
[PASS] V1 wrong password rejected · 401
[PASS] V1 build-stamp has STUDENT_TAG + AI_MODE
== testapi ==
[PASS] §7.3 test API wrong X-Test-Key → 403 · 403
[PASS] §7.3 POST /api/test/reset → 200 {ok:true} · 200
== rules ==
[PASS] V2-V6 submit 21 rule files → 201 · 201
[PASS] V2-V6 R1-R4 + G7 boundary statuses (TEST-DATA §2-§3) · 21 final in 1.5s
== g1g2 ==
[PASS] V7 G1 31 files → 400 · 400 G1_TOO_MANY
[PASS] V7 G1 30 files → 201 · 201
[PASS] §7.1 batch of 30 final within 60 s · 2.0s
[PASS] V7 G2 exactly 5,242,880 bytes → 201 · 201
[PASS] V7 G2 5,242,881 bytes → 400 (whole batch) · 400 G2_TOO_LARGE
[PASS] V7 G2 non-image bytes → 400 · 400 G2_BAD_TYPE
[PASS] V7 rejected batches stored nothing · 31 rows
== g3 ==
[PASS] V8 G3 urgent 5 → 201 · 201
[PASS] V8 G3 urgent 6 → 400 · 400 G3_URGENT_TOO_MANY
[PASS] V8 data-urgent true on the 5 urgent rows · 5 rows
[PASS] V8 /results renders result-row with data-urgent
== g4 ==
[PASS] V9 POST /api/test/dispatcher {paused:false} → 200 · 200
[PASS] V9 G4 seq order 4:1 (1-4 U · 5 N · 6-9 U · 10 N · 11-12 U · 13-20 N) · got UUUUNUUUUNUUNNNNNNNN
[PASS] V9 all urgent picked before normal #3
== g5 ==
[PASS] V10 fail2 → OK with attempts=3 · ('OK', 3)
[PASS] V10 poison → ERROR with attempts=3 · ('ERROR', 3)
[PASS] V10 other item unaffected (OK attempts=1) · ('OK', 1)
== g6 ==
[PASS] V11 G6 200 normal queued → all 201 · [201, 201, 201, 201, 201, 201, 201]
[PASS] V11 telemetry-pending = 200 · 200
[PASS] V11 G6 201st → 429 + Retry-After: 60 · 429 Retry-After=60
[PASS] V11 urgent still accepted when queue full · 201
== override ==
[PASS] V12 staff cannot override → 403 · 403
[PASS] V12 reason 9 chars → 400 · 400
[PASS] V12 reason 10 Thai chars → 200 · 200
[PASS] V12 reason 11 chars → 200 · 200
[PASS] V12 ERROR item cannot be overridden → 409 · 409
[PASS] V12 status changed · original_status kept · OK/WARN
[PASS] V13 report U1 counts after override (total 5 · ok 1 · invalid 1 · error 1 · rate 33.3 · red)
[PASS] V13 report U2 (OK 1 · WARN 1 · rate 50.0 red)
[PASS] V13 CSV row matches report-row · date,unit,total,ok,warn,alert,invalid,error,ok_rate | 2026-12-15,U1,5,1,1,1,1,1,33.3 | 2026-12-15,U2,2,1,1,0,0,0,50.0
[PASS] V13 /report renders report-row data-ok-rate/data-alert
== rbac ==
[PASS] V14 no session → /api/telemetry 401 · 401
[PASS] V14 staff1 → /api/telemetry 403 · 403
[PASS] V14 admin1 → /api/results 403 · 403
[PASS] V14 staff1 → /api/report 403 · 403
[PASS] V14 reviewer1 → POST /api/submit 403 · 403
[PASS] V14 staff2 sees U2 rows only · 2 rows
[PASS] V14 staff1 page /telemetry → redirect to /login · 307 /login?denied=%2Ftelemetry
== v15 ==
[PASS] V15 telemetry 2 upstream rows with count > 0 · 172.20.0.3:8101 up 15, 172.20.0.4:8201 up 15
[PASS] V15 /telemetry renders 2 upstream-row
[PASS] V15 logs/nginx_access.log in log_format hw with 2 upstream addresses · 123 lines · ['172.20.0.3:8101', '172.20.0.4:8201']
== failover ==
  stopped mock-ai-1 · waiting 10 s
[PASS] V16 mock-ai-1 stopped → 20 items none ERROR · 20 final in 3.6s · ERROR=[] · attempts=[1]
  telemetry: 172.20.0.3:8101 up 20, 172.20.0.4:8201 down 0
SUMMARY: 53/53 passed
```

V16: NGINX ลอง `mock-ai-1` ก่อน แล้วหมด `proxy_connect_timeout 2s` จึงส่งต่อไป `mock-ai-0` (`proxy_next_upstream error timeout non_idempotent`) และพัก `mock-ai-1` ไว้ 10 วินาที (`max_fails=1 fail_timeout=10s`) บรรทัดล็อกจริง:
```
3fb590a4a2d30623ba48a5a42576bfce|1797313880.650|172.20.0.4:8201, 172.20.0.3:8101|2.003, 0.205|2.209|200|POST|/v1/detect|hw-3a-omhr9x
ee662e2bf649416ac3526f1315cd80e2|1797313880.761|172.20.0.4:8201, 172.20.0.3:8101|2.002, 0.203|2.206|200|POST|/v1/detect|hw-3a-omhr9x
```
`/telemetry` จึงแสดง `8201` เป็น `down` (`last_fail_at > last_ok_at`, DESIGN §6.5)

## 3. V17 · `BUG_MODE=1` (`scripts/smoke_test.py --only rules,g4 --expect-bugs`)

```
[FAIL] V2-V6 R1-R4 + G7 boundary statuses · a8_f6_s6.jpg: want OK got WARN; a12_f12_s3.jpg: want OK got WARN
[FAIL] V9 G4 seq order 4:1 · got UUUUUNUUUUUNNNNNNNNN
BUG_MODE=1 broken rules: ['R1 (T=20)', 'R3 (N=3)', 'G4 (streak)']
V17 PASS
```
ผลตรงกับ BUGS-SECRET.md: BUG-01, BUG-02 และ BUG-03 · V1 ยังผ่าน (`a8_f8_s8` ได้ `OK`)

## 4. ตรวจ NGINX ด้วย curl (ภายใน container `nginx`)

```
$ curl -i http://127.0.0.1:8080/lb/health
HTTP/1.1 200 OK · X-Request-Id: 68f8ac5b0885dc714991b8a0ff5f4e7a · {"status":"ok"}
$ curl -i -X POST http://127.0.0.1:8080/v1/detect                  # ไม่มี key
HTTP/1.1 401 Unauthorized · X-Request-Id: 5b90ac59… · {"error":"unauthorized"}
$ curl -i -H 'Authorization: Bearer hw-mock-api-key' -H 'X-Attempt: 1' -F file=@a9_f6_s6.jpg http://127.0.0.1:8080/v1/detect
HTTP/1.1 200 OK · X-Request-Id: 9c7ce29a… · X-Upstream: 172.20.0.3:8101 · … "conf_threshold":0.25,"imgsz":640},"answer":{"cola":9,"fanta":6,"sprite":6}
```
`logs/nginx_access.log` (เก็บไว้ ไม่ถูก commit):
```
$ awk -F'|' '$8=="/v1/detect"{print $3}' logs/nginx_access.log | sort | uniq -c
     78 172.20.0.3:8101
     61 172.20.0.4:8201
      4 172.20.0.4:8201, 172.20.0.3:8101
$ awk -F'|' 'NF!=9 || $9!="hw-3a-omhr9x"' logs/nginx_access.log | wc -l
0
```

## 5. สิ่งที่ B13 แก้ไขหรือเพิ่มเพื่อรวมระบบ

| ไฟล์ | การเปลี่ยนแปลง |
|---|---|
| `nginx/nginx.conf` (ใหม่) | `least_conn` ไปยัง `mock-ai-0:8101` และ `mock-ai-1:8201` · `max_fails=1 fail_timeout=10s` · `proxy_next_upstream error timeout non_idempotent` · `proxy_connect_timeout 2s` · `proxy_read_timeout 60s` · `client_max_body_size 32m` · `log_format hw` เขียนที่ `/var/log/nginx/nginx_access.log` (→ `logs/`) · `/lb/health` · ตอบ 401 เมื่อ Bearer key ไม่ตรง · แนบ `X-Request-Id` และ `X-Upstream` แบบ `always` |
| `nginx/templates/hw_auth.conf.template` (ใหม่) | สร้าง `map $http_authorization` จาก env `AI_API_KEY` ด้วย envsubst ของ image nginx จึงไม่มี key อยู่ในไฟล์ conf |
| `mock-ai/Dockerfile` (ใหม่) | `node:22-bookworm-slim` รัน `server.js` |
| `web/instrumentation.ts` + `web/instrumentation-node.ts` (ใหม่) | ตอนบูตทำ migrate + seed ซ้ำได้ แล้วเรียก `startDispatcher()` · แยก import ฝั่ง Node ออกจาก Edge bundle เพราะ build แรกล้มเหลวเมื่อ `pg` ถูกดึงเข้า Edge |
| `web/db/seed.ts` `resetData()` | lock แถว `dispatcher_state` ก่อน `TRUNCATE` ให้ลำดับ lock ตรงกับ claim ของ Dispatcher · เดิม `POST /api/test/reset` ตอบ 500 `deadlock detected` ขณะ worker กำลัง claim |
| `docker-compose.yml` | `name: coolercheck` (เดิมชื่อโปรเจกต์ `app` ไปชนกับโปรเจกต์อื่นบนเครื่อง) · nginx mount `templates/` และรับ env `AI_API_KEY` · web รับ `GIT_COMMIT` สำหรับ build-stamp |
| `.gitignore` (ใหม่) | `.env` · `logs/*.log` · `web/node_modules` · `web/.next` · `ai/serve/secrets/ai_auth.conf` |
| `scripts/smoke_test.py` (ใหม่) | smoke test ตามหัวข้อ V1–V17 ใช้แค่ stdlib |
| `ai/train/train.py` | ค่าเริ่มต้นตาม B02: `--imgsz 1280` · `--epochs 24` · `--batch 16` · `--cache ram` · `--close-mosaic 5` · `--conf-threshold auto` (เลือกบน Validation) |
| `ai/train/common.py` · `eval_val.py` | `CONF_GRID` เป็น 0.10–0.70 ทีละ 0.01 ตาม B02 (เดิม 0.10–0.90 ทีละ 0.05) |
| `ai/serve/server.py` · `start.sh` | อ่าน `imgsz` หรือ `image_size` จาก `train-config.json` (train.py เขียน key `image_size` แต่ serve เดิมอ่านแค่ `imgsz` ทำให้ตกไปใช้ค่าสำรองเสมอ) · ค่าเริ่มต้น 1280 · `CONF_THRESHOLD` มาจาก `conf_threshold` ใน `train-config.json` ที่เลือกบน Validation (ค่าสำรอง 0.25) |

## 6. ข้อจำกัดและสิ่งที่ยังไม่ได้ตรวจ

- ไม่ได้ทดสอบด้วย Playwright ผ่านเบราว์เซอร์ หน้าเว็บตรวจผ่าน HTML ที่ server render (`data-testid` ของ result-row · report-row · upstream-row · telemetry-pending · build-stamp) แต่ยังไม่ได้คลิกฟอร์ม UI จริง
- V13 ส่วนขอบสีแดง 59.9/60.0/60.1 ตรวจด้วย unit test (`rateAlertAttr` และ `okRate10` ใน `tests/rules.test.ts`) ไม่ได้สร้างข้อมูลจริง 1,000 รายการ
- `build-stamp` แสดง `commit=nogit` เพราะโฟลเดอร์นี้ไม่ใช่ git repo · ตอนส่งงานให้ตั้ง `GIT_COMMIT=$(git rev-parse --short HEAD)` ก่อน `docker compose up`
- ฝั่ง GPU (train/serve/loadgen/dashboard) ตรวจได้แค่ syntax (`py_compile` และ `bash -n` ผ่าน) เพราะเครื่องนี้ไม่มี GPU
- mock ตอบ `X-Upstream` เป็น IP ของ container (เช่น `172.20.0.3:8101`) ไม่ใช่ชื่อ service เพราะ `$upstream_addr` ของ NGINX ให้ค่าเป็น IP
