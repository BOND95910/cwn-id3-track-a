/**
 * POST /api/submit — staff only (G12) · multipart: files[] (1 file per image) + urgent
 * FR-02 · FR-03 · DESIGN §6.1-6.2
 *
 * 1. G1 batch size · G3 urgent ≤ 5 · G2 every file JPEG/PNG by magic bytes and ≤ 5,242,880 bytes
 *    → any failure = 400 and nothing is saved
 * 2. files are written to UPLOAD_DIR/<batch id>/ BEFORE the rows exist (so the dispatcher never
 *    claims an item whose file is missing)
 * 3. one transaction: pg_advisory_xact_lock(1006) → (normal batch) P = normal QUEUED + PROCESSING
 *    → P + n > 200 → ROLLBACK, delete files, 429 + Retry-After · else INSERT batch + items → 201
 * All thresholds come from lib/rules.ts (BUG_MODE lives there only).
 */
import { randomUUID } from 'node:crypto';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import type { NextRequest } from 'next/server';
import { requirePermission } from '@/lib/auth';
import { pool } from '@/lib/db';
import { apiError, json, serverError } from '@/lib/http';
import {
  MAX_BATCH_SIZE,
  MAX_FILE_BYTES,
  MAX_URGENT_BATCH,
  MIN_BATCH_SIZE,
  checkBatchSize,
  checkQueueCeiling,
  detectImageType,
  isSizeAllowed,
  isUrgentBatchAllowed,
} from '@/lib/rules';
import { cleanFilename, uploadDir } from '@/lib/uploads';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** DESIGN §6.2 step 1: one lock key for every submit (staff1 and staff2 at the same time). */
const G6_LOCK_KEY = 1006;
const FILE_FIELDS = ['files[]', 'files', 'file'];
const TRUE_VALUES = new Set(['true', '1', 'on', 'yes']);
/** Hard stop for absurd bodies: a legal batch is at most 30 × 5 MiB plus multipart overhead. */
const MAX_BODY_BYTES = MAX_BATCH_SIZE * MAX_FILE_BYTES + 2 * 1024 * 1024;

type Accepted = { name: string; size: number; ext: 'jpg' | 'png'; bytes: Uint8Array };

function fmtBytes(n: number): string {
  return n.toLocaleString('en-US');
}

export async function POST(req: NextRequest) {
  let batchDir: string | null = null;
  try {
    const a = await requirePermission(req, 'submit');
    if (a.res) return a.res;
    const user = a.user;
    if (!user.unit_code) return apiError(403, 'FORBIDDEN', 'บัญชีนี้ไม่มีหน่วยงาน ส่งงานไม่ได้');

    const type = req.headers.get('content-type') ?? '';
    if (!type.includes('multipart/form-data')) {
      return apiError(400, 'BAD_REQUEST', 'ต้องส่งแบบ multipart/form-data พร้อมไฟล์ใน files[]');
    }
    const declared = Number(req.headers.get('content-length') ?? '0');
    if (Number.isFinite(declared) && declared > MAX_BODY_BYTES) {
      return apiError(400, 'TOO_LARGE', `ขนาดคำขอรวมเกินกำหนด (ชุดละไม่เกิน ${MAX_BATCH_SIZE} ไฟล์ ไฟล์ละไม่เกิน ${fmtBytes(MAX_FILE_BYTES)} ไบต์)`);
    }

    let form: FormData;
    try {
      form = await req.formData();
    } catch {
      return apiError(400, 'BAD_REQUEST', 'อ่านข้อมูลที่ส่งมาไม่ได้');
    }

    const files: File[] = [];
    for (const field of FILE_FIELDS) {
      for (const v of form.getAll(field)) {
        if (typeof v === 'string') continue;
        // an empty <input type="file"> posts one nameless 0-byte part: not a file
        if (v.name === '' && v.size === 0) continue;
        files.push(v);
      }
    }
    const urgentRaw = form.get('urgent');
    const urgent = typeof urgentRaw === 'string' && TRUE_VALUES.has(urgentRaw.trim().toLowerCase());
    const n = files.length;

    // G1
    const size = checkBatchSize(n);
    if (size === 'TOO_FEW') {
      return apiError(400, 'G1_TOO_FEW', `ต้องเลือกภาพอย่างน้อย ${MIN_BATCH_SIZE} ไฟล์`, { count: n });
    }
    if (size === 'TOO_MANY') {
      return apiError(400, 'G1_TOO_MANY', `ส่งได้ชุดละไม่เกิน ${MAX_BATCH_SIZE} ไฟล์ (เลือกมา ${n} ไฟล์) ไม่บันทึกทั้งชุด`, {
        count: n,
      });
    }
    // G3
    if (!isUrgentBatchAllowed(n, urgent)) {
      return apiError(400, 'G3_URGENT_TOO_MANY', `ชุดด่วนส่งได้ไม่เกิน ${MAX_URGENT_BATCH} ไฟล์ (เลือกมา ${n} ไฟล์) ไม่บันทึกทั้งชุด`, {
        count: n,
      });
    }
    // G2 · every file, before anything is saved
    const accepted: Accepted[] = [];
    for (const f of files) {
      const name = cleanFilename(f.name);
      if (!isSizeAllowed(f.size)) {
        return apiError(
          400,
          'G2_TOO_LARGE',
          `ไฟล์ ${name} ขนาด ${fmtBytes(f.size)} ไบต์ เกิน ${fmtBytes(MAX_FILE_BYTES)} ไบต์ ไม่บันทึกทั้งชุด`,
          { file: name, size: f.size },
        );
      }
      const bytes = new Uint8Array(await f.arrayBuffer());
      const ext = detectImageType(bytes.subarray(0, 8));
      if (!ext) {
        return apiError(400, 'G2_BAD_TYPE', `ไฟล์ ${name} ไม่ใช่ภาพ JPG หรือ PNG ไม่บันทึกทั้งชุด`, { file: name });
      }
      // size from the bytes actually received (never trust the declared size alone)
      if (!isSizeAllowed(bytes.byteLength) || bytes.byteLength < 1) {
        return apiError(400, 'G2_TOO_LARGE', `ไฟล์ ${name} มีขนาดไม่ถูกต้อง ไม่บันทึกทั้งชุด`, { file: name });
      }
      accepted.push({ name, size: bytes.byteLength, ext, bytes });
    }

    // files first, rows second
    const batchId = randomUUID();
    batchDir = path.join(uploadDir(), batchId);
    await fs.mkdir(batchDir, { recursive: true });
    const paths: string[] = [];
    for (let i = 0; i < accepted.length; i++) {
      const f = accepted[i];
      const p = path.join(batchDir, `${String(i + 1).padStart(2, '0')}-${randomUUID()}.${f.ext}`);
      await fs.writeFile(p, f.bytes);
      paths.push(p);
    }

    const c = await pool().connect();
    let result:
      | { ok: true; items: { id: string; filename: string; enqueue_order: string }[]; createdAt: Date; submitDate: string }
      | { ok: false; retryAfter: number; pending: number };
    try {
      await c.query('BEGIN');
      await c.query('SELECT pg_advisory_xact_lock($1)', [G6_LOCK_KEY]);
      let pending = 0;
      if (!urgent) {
        const r = await c.query<{ p: string }>(
          `SELECT count(*) AS p FROM items WHERE NOT urgent AND status IN ('QUEUED','PROCESSING')`,
        );
        pending = Number(r.rows[0].p);
      }
      const g6 = checkQueueCeiling(pending, n, urgent);
      if (!g6.ok) {
        await c.query('ROLLBACK');
        result = { ok: false, retryAfter: g6.retryAfter, pending };
      } else {
        const b = await c.query<{ created_at: Date }>(
          `INSERT INTO batches (id, unit_code, submitted_by, urgent, item_count)
           VALUES ($1, $2, $3, $4, $5) RETURNING created_at`,
          [batchId, user.unit_code, user.id, urgent, n],
        );
        const items: { id: string; filename: string; enqueue_order: string }[] = [];
        let submitDate = '';
        // one INSERT per file, in file order → enqueue_order follows the order in the batch
        for (let i = 0; i < accepted.length; i++) {
          const r = await c.query<{ id: string; enqueue_order: string; submit_date: string }>(
            `INSERT INTO items (batch_id, unit_code, original_filename, size_bytes, storage_path, urgent,
                                status, attempts, seq, submit_date)
             VALUES ($1, $2, $3, $4, $5, $6, 'QUEUED', 0, NULL, (now() AT TIME ZONE 'Asia/Bangkok')::date)
             RETURNING id, enqueue_order, to_char(submit_date, 'YYYY-MM-DD') AS submit_date`,
            [batchId, user.unit_code, accepted[i].name, accepted[i].size, paths[i], urgent],
          );
          items.push({ id: r.rows[0].id, filename: accepted[i].name, enqueue_order: r.rows[0].enqueue_order });
          submitDate = r.rows[0].submit_date;
        }
        await c.query('COMMIT');
        result = { ok: true, items, createdAt: b.rows[0].created_at, submitDate };
      }
    } catch (e) {
      await c.query('ROLLBACK').catch(() => undefined);
      throw e;
    } finally {
      c.release();
    }

    if (!result.ok) {
      await fs.rm(batchDir, { recursive: true, force: true }).catch(() => undefined);
      batchDir = null;
      return apiError(
        429,
        'G6_QUEUE_FULL',
        `คิวงานปกติเต็ม (ค้าง ${result.pending} + ส่ง ${n} เกินเพดาน) กรุณาลองใหม่ในอีก ${result.retryAfter} วินาที ไม่บันทึกทั้งชุด`,
        { retry_after: result.retryAfter },
        { 'Retry-After': String(result.retryAfter) },
      );
    }
    batchDir = null; // committed: the files now belong to the rows
    return json(
      {
        batch_id: batchId,
        unit: user.unit_code,
        urgent,
        count: n,
        submit_date: result.submitDate,
        created_at: result.createdAt,
        items: result.items,
      },
      201,
    );
  } catch (e) {
    if (batchDir) await fs.rm(batchDir, { recursive: true, force: true }).catch(() => undefined);
    return serverError('submit POST', e);
  }
}
