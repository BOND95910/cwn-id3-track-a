# System Design Document · CoolerCheck (ข้อ 10 · แทร็ก A)

**ระบบ:** CoolerCheck — นับขวด `cola` · `fanta` · `sprite` จากภาพกล้องในตู้แช่ 1920 × 1080  
**แทร็ก:** A · YOLO11s Fine-tune · FastAPI Micro-batching · NGINX `least_conn` + Passive Failover  
**เลขผู้สอบ:** `3` · **Nonce:** `omhr9xwcstrx` · **SEED:** `4201905768` · **ป้ายเครื่อง (`STUDENT_TAG`):** `hw-3a-omhr9x`  
**อ้างอิง:** [REQUIREMENTS.md](REQUIREMENTS.md) · [USER-STORIES.md](USER-STORIES.md) · ไฟล์โจทย์ `problems/10_coolercheck.md` · โจทย์กลาง `README.md`

---

## 1. สถาปัตยกรรมระบบ (Architecture · Mermaid 1/4)

ระบบมี 2 ฝั่งที่คุยกันด้วย HTTP โดยตรง **ไม่มี message broker**
1. **เครื่องเรา** (`hw/app/docker-compose.yml`): เว็บ Next.js พอร์ต `3430` (รวม Dispatcher ไว้ใน process เดียวกัน) · PostgreSQL 16 (ข้อมูลหลัก + Outbox) · ชุดโหมดจำลอง `nginx` + `mock-ai-0` + `mock-ai-1`
2. **เครื่องที่เช่า 1 โหนด × 2 GPU** (โหมด `AI_MODE=gpu`): NGINX ≥ 1.18 พอร์ต `8080` (พอร์ตเดียวที่เปิดออกอินเทอร์เน็ต) `least_conn` + Passive Failover ไปยัง FastAPI micro-batching 8 process (`8101–8104` บน GPU 0 · `8201–8204` บน GPU 1)

```mermaid
flowchart LR
    U["Browser / Playwright"] -->|"HTTP :3430"| WEB["Next.js Web :3430<br/>Rule Engine web/lib/rules.ts"]

    subgraph LOCAL["Local machine - docker compose"]
        WEB <-->|"SQL"| DB[("PostgreSQL 16<br/>Outbox + Overrides")]
        WEB -->|"save upload"| VOL["Volume /data/uploads"]
        DISP["Dispatcher loop<br/>G4 4:1 and G5 retry"] <-->|"FOR UPDATE SKIP LOCKED"| DB
        DISP -->|"read image"| VOL
        MNGX["nginx :8080<br/>least_conn + failover"]
        M0["mock-ai-0 :8101"]
        M1["mock-ai-1 :8201"]
        MNGX --> M0
        MNGX --> M1
        MNGX -->|"log_format hw"| MLOG["hw/app/logs/nginx_access.log"]
    end

    subgraph GPU["Rented node 2 GPU - label STUDENT_TAG"]
        NGX["NGINX ≥ 1.18 :8080<br/>least_conn + failover"]
        G0["GPU 0 FastAPI micro-batch<br/>:8101 - :8104"]
        G1["GPU 1 FastAPI micro-batch<br/>:8201 - :8204"]
        NGX -->|"CUDA_VISIBLE_DEVICES=0"| G0
        NGX -->|"CUDA_VISIBLE_DEVICES=1"| G1
        NGX -->|"log_format hw"| GLOG["~/hw/results/serving/nginx_access.log"]
    end

    DISP -->|"AI_MODE=mock + Bearer key"| MNGX
    DISP -->|"AI_MODE=gpu + Bearer key"| NGX
```

**หลักการออกแบบ**
- เครื่องที่เช่าเรียกกลับมาเครื่องเราไม่ได้ → **Dispatcher เป็นฝ่ายเรียก NGINX เสมอ**
- **กติกา R1–R4 และ G7 คิดที่เว็บเท่านั้น** (`web/lib/rules.ts` ไฟล์เดียว) ฝั่ง GPU/mock ส่งกลับเฉพาะกรอบที่ตรวจพบ · เว็บนับกรอบเองจาก `raw.boxes` ที่ `conf ≥ raw.conf_threshold` เพื่อให้ `answer` คำนวณซ้ำจาก `raw` ได้เสมอ
- สลับโหมดด้วย `.env`: `AI_MODE=mock` → `AI_BASE_URL=http://nginx:8080` · `AI_MODE=gpu` → `AI_BASE_URL=http://<VAST_IP>:<พอร์ตที่แมปกับ 8080>`

---

## 2. แบบจำลองข้อมูล (ER Diagram · Mermaid 2/4)

```mermaid
erDiagram
    UNITS |o--o{ USERS : assigns
    UNITS ||--o{ BATCHES : owns
    UNITS ||--o{ ITEMS : belongs_to
    USERS ||--o{ SESSIONS : holds
    USERS ||--o{ BATCHES : submits
    USERS ||--o{ OVERRIDES : performs
    BATCHES ||--|{ ITEMS : contains
    ITEMS ||--o{ OVERRIDES : audited_by

    UNITS {
        text code PK
        text name
    }
    USERS {
        int id PK
        text username UK
        text password_hash
        text role
        text unit_code FK
    }
    SESSIONS {
        text token_hash PK
        int user_id FK
        timestamptz expires_at
    }
    BATCHES {
        uuid id PK
        text unit_code FK
        int submitted_by FK
        boolean urgent
        int item_count
        timestamptz created_at
    }
    ITEMS {
        uuid id PK
        uuid batch_id FK
        text unit_code FK
        date submit_date
        text original_filename
        bigint size_bytes
        text storage_path
        boolean urgent
        bigint enqueue_order UK
        text status
        text original_status
        int seq
        int attempts
        int cnt_cola
        int cnt_fanta
        int cnt_sprite
        jsonb raw
        text x_upstream
        text x_request_id
        text last_error
        timestamptz created_at
        timestamptz picked_at
        timestamptz finished_at
    }
    OVERRIDES {
        bigint id PK
        uuid item_id FK
        int edited_by FK
        text status_before
        text status_after
        text reason
        timestamptz edited_at
    }
    DISPATCHER_STATE {
        int id PK
        boolean paused
        int consecutive_urgent
        int next_seq
    }
    UPSTREAM_STATS {
        text upstream PK
        int response_count
        timestamptz last_response_at
        timestamptz last_ok_at
        timestamptz last_fail_at
    }
```

**ดัชนีและข้อบังคับ**
- `items_outbox_idx ON items (urgent DESC, enqueue_order) WHERE status = 'QUEUED'` — หยิบด่วน/ปกติที่เก่าที่สุดได้เร็ว
- `items_unit_date_idx ON items (unit_code, submit_date, status)` — รายงานรายวัน G9–G11
- `items_created_idx ON items (created_at DESC, enqueue_order DESC)` — `/results` ใหม่อยู่บน
- `CHECK (status IN ('QUEUED','PROCESSING','OK','WARN','ALERT','INVALID','ERROR'))` · `CHECK (attempts BETWEEN 0 AND 3)`
- `original_status` เขียนครั้งเดียวเมื่อได้สถานะสุดท้ายครั้งแรก · `overrides` เพิ่มอย่างเดียว
- `submit_date = (now() AT TIME ZONE 'Asia/Bangkok')::date`
- `enqueue_order` มาจาก sequence ของฐานข้อมูล ตามลำดับไฟล์ในชุด (ใช้เรียง FIFO ในกลุ่มเดียวกัน)

---

## 3. ลำดับการทำงาน (Sequence Diagram · Mermaid 3/4)

```mermaid
sequenceDiagram
    actor S as Staff U1 or U2
    participant W as Next.js Web 3430
    participant DB as PostgreSQL Outbox
    participant D as Dispatcher
    participant N as NGINX least_conn 8080
    participant G as FastAPI GPU0 or GPU1 or mock
    actor R as Reviewer

    S->>W: 1 POST /api/submit files and urgent flag
    W->>W: 2 Check G1 1-30, G2 JPG or PNG up to 5 MiB, G3 urgent up to 5
    W->>DB: 3 Advisory lock then count P for G6 when batch is normal
    alt P + n above 200
        W-->>S: HTTP 429 with Retry-After, zero rows saved
    else batch accepted
        W->>DB: 4 INSERT batch and items as QUEUED, attempts 0, seq NULL
        W-->>S: HTTP 201
    end

    loop while dispatcher not paused
        D->>DB: 5 Claim next item by G4 rule with FOR UPDATE SKIP LOCKED
        Note over D,DB: seq set on first claim, status PROCESSING, attempts 1
        loop until success or 3 attempts
            D->>N: 6 POST /v1/detect with Bearer key and X-Attempt
            N->>G: 7 least_conn forward, next upstream on error or timeout
            alt HTTP 200 with valid JSON
                G-->>N: raw boxes, conf_threshold, imgsz
                N-->>D: 200 with X-Upstream and X-Request-Id
                D->>D: 8 Count boxes per class then evaluateStatus R1-R4 and G7
                D->>DB: 9 Save counts, raw, status, original_status, upstream stats
            else non 200 or timeout 60 s
                N-->>D: 5xx or timeout
                D->>DB: 10 attempts plus 1 and retry, or ERROR after attempt 3
            end
        end
    end

    S->>W: 11 GET /results own unit only
    R->>W: 12 POST /api/items/id/override with reason of 10 chars or more
    W->>DB: 13 INSERT overrides and UPDATE items.status, keep original_status
    R->>W: 14 GET /report and /api/report/csv
```

---

## 4. แผนภาพสถานะของรายการ (State Diagram · Mermaid 4/4)

```mermaid
stateDiagram-v2
    [*] --> QUEUED : batch passes G1 G2 G3 G6
    QUEUED --> PROCESSING : first claim under G4, seq assigned
    PROCESSING --> PROCESSING : attempt failed and attempts below 3
    PROCESSING --> ERROR : attempt 3 failed (G5)
    PROCESSING --> INVALID : T is 0 or T above 45 (R4)
    PROCESSING --> ALERT : T below 10 or N is 0 (R1 R2)
    PROCESSING --> WARN : T from 10 to 19 or N is 1 or 2 (R1 R3)
    PROCESSING --> OK : T from 20 to 45 and N at least 3

    OK --> WARN : reviewer override G8
    OK --> ALERT : reviewer override G8
    OK --> INVALID : reviewer override G8
    WARN --> OK : reviewer override G8
    WARN --> ALERT : reviewer override G8
    WARN --> INVALID : reviewer override G8
    ALERT --> OK : reviewer override G8
    ALERT --> WARN : reviewer override G8
    ALERT --> INVALID : reviewer override G8
    INVALID --> OK : reviewer override G8
    INVALID --> WARN : reviewer override G8
    INVALID --> ALERT : reviewer override G8

    ERROR --> [*] : final, staff may resubmit as a new item
```

การประเมินสถานะ (G7 อยู่ในลำดับของ `if`):

```ts
// web/lib/rules.ts
export function evaluateStatus({ cola, fanta, sprite }: Counts): Status {
  const T = cola + fanta + sprite;
  const N = Math.min(cola, fanta, sprite);
  if (T === 0 || T > 45) return 'INVALID';   // R4
  if (T < 10 || N === 0) return 'ALERT';      // R1 · R2
  if (T <= 19 || N <= 2) return 'WARN';       // R1 · R3
  return 'OK';
}
```

---

## 5. API Contract · Dispatcher ↔ NGINX ↔ Upstream

ใช้สัญญาเดียวกันทั้งโหมด GPU และโหมดจำลอง · สคริปต์วัดผล (`ai/eval/`) และ `loadgen` เรียกด้วยสัญญาเดียวกัน

### 5.1 Endpoints

| Method และ Path | ผู้ตอบ | Auth | หน้าที่ |
|---|---|---|---|
| `GET /lb/health` | NGINX | ไม่ต้อง | `200 {"status":"ok"}` ตรวจว่า NGINX เปิดอยู่ |
| `GET /health` | upstream แต่ละตัว | ไม่ต้อง | ความพร้อมของ process (โหลดโมเดลเสร็จแล้ว) |
| `POST /v1/detect` | NGINX → upstream (`least_conn`) | `Authorization: Bearer <AI_API_KEY>` | รับภาพ 1 ไฟล์ คืนกรอบของขวด 3 คลาส |

### 5.2 Request · `POST /v1/detect`

- **Headers:** `Authorization: Bearer <AI_API_KEY>` (NGINX ตอบ `401` เมื่อไม่มีหรือไม่ตรง และไม่ส่งต่อ · upstream ตรวจซ้ำ) · `Content-Type: multipart/form-data` · `X-Attempt: 1|2|3` (ให้ mock ทำ `fail2` ได้ตรงแม้ NGINX สลับ container)
- **Body:** field `file` = ไบต์ของภาพ JPG/PNG พร้อมชื่อไฟล์เดิม (เช่น `a9_f7_s5.jpg`) · ภาพ 1920 × 1080 **ไม่ย่อก่อนส่ง** · ฝั่ง AI ย่อเป็น `imgsz` เอง
- **Timeout:** Dispatcher 60,000 ms (นับถึงได้คำตอบครบ) · NGINX `proxy_connect_timeout 2s; proxy_read_timeout 60s; client_max_body_size 32m;`

### 5.3 Response · `200 OK`

- **Headers (NGINX แนบด้วย `always`):** `X-Request-Id: <32 ตัวอักษรฐาน 16>` (`$request_id`) · `X-Upstream: <$upstream_addr>` เช่น `127.0.0.1:8203`
- **Body:**

```json
{
  "server": "gpu1-8203",
  "batch_size": 6,
  "queue_ms": 3.1,
  "model_ms": 21.7,
  "raw": {
    "boxes": [
      {"cls": "coca-cola", "conf": 0.9312, "xyxy": [412, 188, 501, 455]},
      {"cls": "fanta", "conf": 0.8840, "xyxy": [530, 190, 611, 452]},
      {"cls": "sprite", "conf": 0.1830, "xyxy": [1500, 610, 1580, 880]}
    ],
    "conf_threshold": 0.25,
    "imgsz": 1280
  },
  "answer": {"cola": 1, "fanta": 1, "sprite": 0}
}
```

- `raw.boxes` = **ทุกกรอบที่ `conf ≥ 0.10`** · `conf` ทศนิยม 4 ตำแหน่ง · `xyxy` เป็นพิกเซลของภาพต้นฉบับ 1920 × 1080 · `cls` เป็นชื่อในเฉลยดิบ `coca-cola` · `fanta` · `sprite`
- `raw.conf_threshold` = ค่าเดียวที่เลือกจาก Validation (0.10–0.90) ใช้ตลอดทั้ง Baseline และโมเดลที่เทรน · `raw.imgsz` = ขนาดภาพที่โมเดลใช้
- `answer` = จำนวนกรอบที่ `conf ≥ conf_threshold` ต่อคลาส (`cola` · `fanta` · `sprite` · จำนวนเต็ม 0–999) · **Dispatcher นับเองจาก `raw` แล้วใช้ค่าที่นับเอง**
- **Error:** `400` ภาพอ่านไม่ได้ · `401` key ผิด · `413` ไฟล์ใหญ่เกิน · `500` inference ล้มเหลว (และ mock `poison`/`fail2`) · `502`/`503`/`504` upstream ล่มหรือหมดเวลา → นับเป็นความพยายามที่ล้มเหลวตาม G5

### 5.4 NGINX (แบบที่ 3) และรูปแบบล็อก

```nginx
log_format hw '$request_id|$msec|$upstream_addr|$upstream_response_time|$request_time|$status|$request_method|$uri|hw-3a-omhr9x';
access_log /root/hw/results/serving/nginx_access.log hw;
error_log  /root/hw/results/serving/nginx_error.log warn;

upstream detect {
    least_conn;
    server 127.0.0.1:8101 max_fails=1 fail_timeout=10s;
    server 127.0.0.1:8102 max_fails=1 fail_timeout=10s;
    server 127.0.0.1:8103 max_fails=1 fail_timeout=10s;
    server 127.0.0.1:8104 max_fails=1 fail_timeout=10s;
    server 127.0.0.1:8201 max_fails=1 fail_timeout=10s;
    server 127.0.0.1:8202 max_fails=1 fail_timeout=10s;
    server 127.0.0.1:8203 max_fails=1 fail_timeout=10s;
    server 127.0.0.1:8204 max_fails=1 fail_timeout=10s;
    keepalive 64;
}
# location /v1/ : ตรวจ $http_authorization · proxy_next_upstream error timeout non_idempotent;
# add_header X-Request-Id $request_id always;  add_header X-Upstream $upstream_addr always;
```

| แบบ | ไฟล์ | upstream | ค่าตั้ง |
|---|---|---|---|
| `c1` | `nginx_c1.conf` | `127.0.0.1:8101` ตัวเดียว (GPU 0) | `MAX_BATCH=1` |
| `c2` | `nginx_c2.conf` | `127.0.0.1:8101` ตัวเดียว (GPU 0) | micro-batching `MAX_BATCH=32` · รอ 5 ms |
| `c3` | `nginx.conf` | 8 upstream ทั้ง 2 GPU | 4 process ต่อ GPU · `MAX_BATCH=32` · รอ 5 ms · `max_fails=1 fail_timeout=10s` |

ค่าที่ใช้จริงรายงานใน `results/serving/SERVING.md` · โหมดจำลองใช้ upstream `mock-ai-0:8101` และ `mock-ai-1:8201` ด้วย `least_conn` + Failover และรูปแบบล็อกเดียวกัน เขียนที่ `hw/app/logs/nginx_access.log`

---

## 6. การออกแบบ Outbox และ Dispatcher (G3 · G4 · G5 · G6)

### 6.1 G3 · ชุดด่วน (ตรวจที่ `POST /api/submit`)
- เฉพาะบทบาท `staff` · อ่าน `urgent` (boolean)
- `urgent = true` → ต้อง `1 ≤ n ≤ MAX_URGENT_BATCH (5)` · `urgent = false` → `1 ≤ n ≤ 30` (G1) · ผิด → `400` + ข้อความใน `submit-error` ก่อนเปิด transaction
- ทุกไฟล์ตรวจ magic bytes (JPEG `FF D8 FF` · PNG `89 50 4E 47 0D 0A 1A 0A`) และ `size ≤ 5,242,880` (G2) ก่อน `INSERT`
- เพดานทุกตัวอ่านจาก `web/lib/rules.ts` ฝั่ง server เท่านั้น (หน้าเว็บไม่ฮาร์ดโค้ด) เพื่อให้ `BUG_MODE` มีผลผ่าน UI จริง

### 6.2 G6 · เพดานคิว 200 และ HTTP 429
ใน transaction เดียว:
1. `SELECT pg_advisory_xact_lock(1006)` — กัน `staff1` กับ `staff2` ส่งพร้อมกันแล้วเกินเพดาน
2. `urgent = true` → ข้าม G6
3. `urgent = false` → `P = SELECT count(*) FROM items WHERE NOT urgent AND status IN ('QUEUED','PROCESSING')`
4. ถ้า `P + n > 200`: `retryAfter = max(60, ceil((P + n − 200) / 8) × 60)` → `ROLLBACK` ลบไฟล์ชั่วคราว → ตอบ `429` + header `Retry-After: <retryAfter>` + JSON `{"error": "...", "retry_after": retryAfter}`
5. มิฉะนั้น `INSERT` batch + items (`QUEUED`) แล้ว `COMMIT` → `201`

### 6.3 G4 · ลำดับ 4 : 1 และ `data-seq`
ตาราง `dispatcher_state` 1 แถว (`id = 1`): `paused` · `consecutive_urgent` · `next_seq` · ทุกการหยิบเป็น claim transaction:
1. `SELECT * FROM dispatcher_state WHERE id = 1 FOR UPDATE` — serialize การหยิบทุก worker ทำให้ `seq` เรียงแน่นอน
2. `paused = true` → `COMMIT` แล้วรอ 200 ms
3. `normal_waiting = EXISTS (SELECT 1 FROM items WHERE status = 'QUEUED' AND NOT urgent)`
4. ถ้า `normal_waiting AND consecutive_urgent ≥ MAX_URGENT_STREAK (4)` → หยิบปกติที่เก่าที่สุด และตั้ง `consecutive_urgent = 0`
5. มิฉะนั้นหยิบด่วนที่เก่าที่สุดก่อน (`consecutive_urgent += 1`) · ไม่มีด่วน → หยิบปกติที่เก่าที่สุด (`consecutive_urgent = 0`)
6. ทุกการเลือกใช้ `ORDER BY enqueue_order FOR UPDATE SKIP LOCKED LIMIT 1` · `next_seq += 1` → `seq = next_seq` · `status = 'PROCESSING'` · `attempts = 1` · `picked_at = now()` → `COMMIT`
7. ส่ง HTTP นอก transaction · worker พร้อมกัน 4 ตัว (ชุด 30 รายการ × 200 ms ≈ 1.5 วินาที)

ตัวอย่างที่ V9 ใช้ (หยุด Dispatcher → ปกติ 10 → ด่วน 5 + 5 → เปิด): `seq` 1–4 ด่วน · 5 ปกติ · 6–9 ด่วน · 10 ปกติ · 11–12 ด่วน · 13–20 ปกติ → ด่วนทั้ง 10 รายการถูกหยิบก่อนปกติรายการที่ 3

### 6.4 G5 · ลองซ้ำไม่เกิน 3 ครั้ง
- worker เดิมส่ง `POST /v1/detect` พร้อม `X-Attempt: <attempts>` timeout 60 วินาที
- **สำเร็จ** (HTTP 200 + JSON ถูก schema): นับกรอบจาก `raw` → `evaluateStatus()` → บันทึก `cnt_*` · `raw` · `status` · `original_status` · `x_request_id` · `x_upstream` · `finished_at`
- **ล้มเหลว** (ไม่ใช่ 200 · เกิน 60 วินาที · เชื่อมต่อไม่ได้ · JSON ผิด): บันทึก `last_error` และ header ที่ได้รับ (ถ้ามี)
  - `attempts < 3` → `attempts += 1` ในฐานข้อมูลก่อน แล้วส่งใหม่ทันที (`seq` เดิม ไม่แตะตัวนับ G4)
  - `attempts = 3` → `status = original_status = 'ERROR'` · ไม่มีครั้งที่ 4 · พนักงานขายส่งไฟล์เดิมใหม่ได้เป็นรายการใหม่
- รายการอื่นในชุดไม่รอรายการที่ล้มเหลว

### 6.5 `upstream-row` บน `/telemetry`
- ทุกคำตอบ HTTP (แม้ 500) จาก upstream ใด → `upstream_stats.response_count += 1` · `last_response_at = now()` · สำเร็จ → `last_ok_at` · ล้มเหลว → `last_fail_at`
- `data-upstream` = ค่าเดียวกับ `X-Upstream` · `data-count` = `response_count` ตั้งแต่ reset
- แถวของ upstream ที่ตั้งค่าไว้แสดงตั้งแต่ต้นด้วย `data-count = 0` (1 แถวต่อ upstream แม้ยังไม่มีคำตอบหลัง reset): รายชื่อจาก `AI_UPSTREAMS` (`host:port` คั่นด้วย `,`) · ไม่ตั้งในโหมดจำลอง = `mock-ai-0:8101,mock-ai-1:8201` · แปลงชื่อเป็น `ip:port` แบบเดียวกับ `X-Upstream` และจำที่อยู่ล่าสุดไว้เมื่อ container หยุด (แก้ 16 ธ.ค. · เดิมแถวมาจาก `upstream_stats` อย่างเดียว)
- `data-state = "down"` เมื่อ (ก) คำขอล่าสุดที่ส่งไป upstream นี้ล้มเหลว (`last_fail_at > last_ok_at`) หรือ (ข) ไม่มีคำตอบจาก upstream นี้ใน 30 วินาทีล่าสุด ขณะที่ upstream อื่นมี · มิฉะนั้น `"up"`

---

## 7. ข้อกำหนดของเว็บเพื่อการตรวจ (ครบ 5 ส่วน)

### ส่วนที่ 1 · การเปิดระบบ

```bash
cd hw/app
cp .env.example .env
docker compose up -d --build
```

- หลังคำสั่งที่ 3 จบ `GET http://127.0.0.1:3430/api/health` ตอบ `200` พร้อม `{"status":"ok"}` ภายใน **600 วินาที** โดยไม่ต้องแก้ไฟล์ใด (migrate + seed อัตโนมัติตอน `web` เริ่ม)
- ค่าใน `.env.example` (โหมดจำลอง): `AI_MODE=mock` · `AI_BASE_URL=http://nginx:8080` · `AI_API_KEY=hw-mock-api-key` · `ENABLE_TEST_API=1` · `TEST_KEY=hw-test-key` · `BUG_MODE=0` · `MOCK_DELAY_MS=200` · `STUDENT_TAG=hw-3a-omhr9x` · `VAST_INSTANCE_ID=` (ว่างในโหมดจำลอง)
- service ใน `docker-compose.yml`: `web` · `db` · `nginx` · `mock-ai-0` · `mock-ai-1` (Dispatcher รันใน process ของ `web` ไม่เพิ่ม service)
- NGINX โหมดจำลองใช้ `least_conn` + Failover (`max_fails=1 fail_timeout=10s` · `proxy_next_upstream error timeout non_idempotent`) และรูปแบบล็อก `hw` เขียนที่ `hw/app/logs/nginx_access.log` (mount ออกนอก container)
- ชุด 30 รายการได้สถานะสุดท้ายครบภายใน **60 วินาที**

### ส่วนที่ 2 · บัญชีทดสอบ (รหัสผ่าน `Hw-test-pass` เฉพาะโหมดจำลอง)

| ชื่อผู้ใช้ | บทบาท | หน่วยงาน | สิทธิ์ |
|---|---|---|---|
| `staff1` | ผู้ส่งงาน (พนักงานขายเขตเหนือ) | `U1` | `/submit` · `/results` เฉพาะ `U1` |
| `staff2` | ผู้ส่งงาน (พนักงานขายเขตใต้) | `U2` | `/submit` · `/results` เฉพาะ `U2` |
| `reviewer1` | ผู้ตรวจทาน (หัวหน้าเขตขาย) | ทุกหน่วยงาน | `/results` ทุกเขต + แก้ผล · `/report` + CSV |
| `admin1` | ผู้ดูแลระบบ (เจ้าหน้าที่ไอที) | — | `/telemetry` เท่านั้น |

### ส่วนที่ 3 · ตัวประมวลผลจำลองและ API สำหรับทดสอบ

- `mock-ai-0` และ `mock-ai-1` ใช้ API contract เดียวกับฝั่ง GPU (`GET /health` · `POST /v1/detect` · ตรวจ Bearer key) หน่วง `MOCK_DELAY_MS` ms ต่อรายการ
- อ่านชื่อไฟล์หลังตัด path และนามสกุล ตามลำดับ:
  1. มีคำว่า `poison` → HTTP `500` ทุกครั้ง
  2. มีคำว่า `fail2` → HTTP `500` เมื่อ `X-Attempt` เป็น 1 หรือ 2 · ครั้งที่ 3 ตอบปกติ
  3. จำนวนจาก regex `^a(\d+)_f(\d+)_s(\d+)` (ยอมให้มีข้อความต่อท้าย เช่น `a9_f7_s5_a.jpg`) · ไม่ตรงรูปแบบหรือค่าใดเกิน 999 → ค่าตั้งต้น `a8_f8_s8`
  4. สร้าง `raw.boxes` จำนวนตรงกับค่าที่อ่านได้ (`cls` `coca-cola`/`fanta`/`sprite` · `conf` 0.9000 · `xyxy` อยู่ในกรอบ 1920 × 1080) · `conf_threshold` 0.25 · `imgsz` 640
- API ทดสอบ (เปิดเมื่อ `ENABLE_TEST_API=1` · ต้องมี header `X-Test-Key: hw-test-key` ไม่ตรงตอบ `403`)

| API | ผล |
|---|---|
| `POST /api/test/reset` | ล้าง `items` · `batches` · `overrides` · `upstream_stats` และไฟล์อัปโหลด คงบัญชีผู้ใช้ · `paused = false` · `consecutive_urgent = 0` · `next_seq = 0` → `200 {"ok":true}` |
| `POST /api/test/dispatcher` body `{"paused": true}` หรือ `{"paused": false}` | หยุดหรือเปิด Dispatcher → `200 {"paused": ...}` |

### ส่วนที่ 4 · หน้าเว็บและ `data-testid`

| หน้า | เส้นทาง | `data-testid` |
|---|---|---|
| เข้าสู่ระบบ | `/login` | `login-username` · `login-password` · `login-submit` · `login-error` |
| ส่งงาน | `/submit` | `submit-files` (`<input type="file" multiple>`) · `submit-urgent` (checkbox) · `submit-send` · `submit-error` · (โจทย์นี้รับภาพ จึงใช้ `submit-files` แทน `submit-text` ที่เป็นทางเลือกของโจทย์ข้อความ) |
| ผล | `/results` | `result-row` (1 แถวต่อ 1 รายการ) · ปุ่ม `override-open` ในแถว (เห็นเฉพาะ `reviewer1`) |
| แก้ผล | กล่องโต้ตอบใน `/results` | `override-status` (select) · `override-reason` · `override-submit` · `override-error` |
| รายงานรายวัน | `/report` | `report-date` (`<input type="date">`) · `report-row` (1 แถวต่อ 1 หน่วยงาน) · `report-export-csv` |
| สถานะระบบ | `/telemetry` | `telemetry-pending` (รายการปกติ `QUEUED` + `PROCESSING`) · `upstream-row` (1 แถวต่อ 1 upstream) |
| ทุกหน้า | ท้ายหน้า | `build-stamp`: `STUDENT_TAG` · `AI_MODE` · รหัส commit แบบสั้น · เวลา UTC ของเซิร์ฟเวอร์ · (โหมด GPU) instance id ของ Vast.ai |

| องค์ประกอบ | แอตทริบิวต์ |
|---|---|
| `result-row` | `data-item` (ชื่อไฟล์) · `data-unit` · `data-urgent` (`true`/`false`) · `data-status` · `data-original-status` · `data-seq` (เริ่ม 1 · ว่างเมื่อยังไม่ถูกหยิบ) · `data-attempts` (0–3) · `data-upstream` · `data-request-id` |
| `report-row` | `data-unit` · `data-ok-rate` (เช่น `60.0` หรือ `NA`) · `data-alert` (`red`/`none`) · `data-total` · `data-n-ok` · `data-n-warn` · `data-n-alert` · `data-n-invalid` · `data-n-error` |
| `upstream-row` | `data-upstream` (ค่าเดียวกับ `X-Upstream`) · `data-state` (`up`/`down`) · `data-count` (จำนวนคำตอบตั้งแต่ reset) |

- `/results` แสดงทุกรายการที่มีสิทธิ์เห็นในหน้าเดียว **ไม่แบ่งหน้า** (≥ 300 แถว) ใหม่อยู่บน · ค่าเริ่มต้นไม่กรอง
- `/report` เปิดมาเป็นวันนี้ตาม Asia/Bangkok · `total` = `OK` + `WARN` + `ALERT` + `INVALID` + `ERROR` (เฉพาะสถานะสุดท้าย)
- คำขอที่ถูกปฏิเสธแสดงข้อความใน `submit-error` หรือ `override-error` และ **ไม่บันทึกรายการใดในชุดนั้น** · G6 ตอบ HTTP `429` + `Retry-After` ที่ API ส่งชุด
- ผู้ใช้ที่ไม่มีสิทธิ์เข้าหน้าใด ถูกพากลับ `/login` หรือได้ `403`

### ส่วนที่ 5 · สิ่งที่ชุดทดสอบของผู้สอนตรวจ (หมวด V · 22 คะแนน · K14)

| รหัส | ทดสอบอะไร | กลไกที่รองรับ |
|---|---|---|
| **V1** | เปิดระบบ · `/api/health` · ล็อกอิน 4 บัญชี · รหัสผิดเข้าไม่ได้ · รายการปกติได้ `OK` | compose พอร์ต 3430 · migrate + seed · ค่าตั้งต้น mock `a8_f8_s8` → `OK` |
| **V2–V5** | R1 · R2 · R3 · R4 ที่ค่าขอบ 3 จุด | `evaluateStatus()` ใน `web/lib/rules.ts` + unit test ทุกค่าขอบ |
| **V6** | G7 | ลำดับ `if` ใน `evaluateStatus()` (`INVALID` → `ALERT` → `WARN` → `OK`) |
| **V7** | G1 30/31 · G2 พอดีขีดจำกัด/เกิน | ตรวจทั้งชุดก่อน `INSERT` ใน `POST /api/submit` |
| **V8** | G3 ด่วน 5 รับ / 6 ปฏิเสธ · `data-urgent` | `MAX_URGENT_BATCH` ฝั่ง server |
| **V9** | G4 ด่วนติดกันไม่เกิน 4 ขณะมีปกติรอ · ด่วนทุกรายการก่อนปกติรายการที่ 3 | `dispatcher_state` + claim transaction + `POST /api/test/dispatcher` |
| **V10** | G5 `fail2` → ผลปกติ `data-attempts=3` · `poison` → `ERROR` `data-attempts=3` | `X-Attempt` + ลองซ้ำใน worker เดิม |
| **V11** | G6 ค้าง 200 รับ · 201 → `429` + `Retry-After: 60` · ด่วนยังรับ | advisory lock + สูตร Retry-After |
| **V12** | G8 สิทธิ์ · เหตุผล 9/10/11 · สถานะเดิมยังอยู่ | `[...reason.trim()].length ≥ 10` + `overrides` เพิ่มอย่างเดียว |
| **V13** | G9 · G10 · G11 สีแดง 59.9/60.0/60.1 · ไม่นับ `INVALID` · เปลี่ยนตามการแก้ผล · CSV ตรง `report-row` | `rate10` จำนวนเต็ม · `rate10 < 600` · รายงานและ CSV ใช้ฟังก์ชันเดียวกัน |
| **V14** | G12 | ตรวจสิทธิ์ใน middleware และทุก API route |
| **V15** | 30 รายการ → `upstream-row` 2 แถว `data-count > 0` · `nginx_access.log` มี upstream 2 ที่อยู่ | `least_conn` + `upstream_stats` |
| **V16** | `docker compose stop mock-ai-1` → รอ 10 วินาที → 20 รายการไม่เป็น `ERROR` | `proxy_next_upstream error timeout` + `max_fails=1 fail_timeout=10s` + retry G5 |
| **V17** | `BUG_MODE=1` ผิดอย่างน้อย 3 กติกาใน R1–R4 และ G3–G6 | 3 บั๊กใน `web/lib/rules.ts` ตาม `BUGS-SECRET.md` |

---

## 8. โครงสร้างโค้ดเป้าหมายใต้ `hw/app/`

```text
hw/app/
├── docker-compose.yml     # web :3430 · db · nginx :8080 · mock-ai-0 · mock-ai-1
├── .env.example           # AI_MODE=mock · STUDENT_TAG=hw-3a-omhr9x · TEST_KEY=hw-test-key
├── logs/                  # nginx_access.log · nginx_error.log (โหมดจำลอง)
├── nginx/nginx.conf       # least_conn + failover + log_format hw
├── mock-ai/               # mock server a<cola>_f<fanta>_s<sprite> · poison · fail2
├── web/                   # Next.js + PostgreSQL + Dispatcher
│   ├── lib/rules.ts       # R1–R4 · G1–G10 · BUG_MODE (ไฟล์เดียว)
│   ├── dispatcher/        # claim G4 · retry G5 · upstream_stats
│   └── app/               # /login /submit /results /report /telemetry /api/*
├── dashboard/             # Live Training Dashboard 1280×720 + สคริปต์จับภาพทุก 20 วินาที
└── ai/
    ├── train/             # prepare_data.py · train.py (baseline.pt จบ epoch 3) · eval_val.py
    ├── serve/             # server.py (FastAPI micro-batch) · nginx.conf · nginx_c1.conf · nginx_c2.conf · start.sh
    ├── eval/              # eval_hidden.py (baseline/trained ผ่าน :8080 · พร้อมกัน 4 คำขอ)
    └── loadgen/           # loadgen.py (c1/c2/c3) · failover.py · summarize.py
```
