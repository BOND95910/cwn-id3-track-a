/**
 * POST /api/items/:id/override {status, reason} — reviewer only (G8 · G12 · FR-07)
 * - item must have a final status OK/WARN/ALERT/INVALID; new status is one of those and differs
 * - reason ≥ 10 code points after trim (isReasonAllowed in lib/rules.ts)
 * - INSERT overrides (append-only) + UPDATE items.status · original_status never changes
 * GET /api/items/:id/override — override history (reviewer only)
 */
import type { NextRequest } from 'next/server';
import { requirePermission } from '@/lib/auth';
import { pool } from '@/lib/db';
import { apiError, isUuid, json, readBody, serverError } from '@/lib/http';
import { MIN_REASON_LENGTH, STATUSES, isReasonAllowed, type Status } from '@/lib/rules';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Ctx = { params: Promise<{ id: string }> };

export async function POST(req: NextRequest, ctx: Ctx) {
  try {
    const a = await requirePermission(req, 'override');
    if (a.res) return a.res;
    const { id } = await ctx.params;
    if (!isUuid(id)) return apiError(404, 'NOT_FOUND', 'ไม่พบรายการ');

    const body = await readBody(req);
    if (!body) return apiError(400, 'BAD_REQUEST', 'รูปแบบคำขอไม่ถูกต้อง');
    const status = typeof body.status === 'string' ? body.status.trim().toUpperCase() : '';
    const reason = typeof body.reason === 'string' ? body.reason : '';
    if (!(STATUSES as readonly string[]).includes(status)) {
      return apiError(400, 'BAD_STATUS', 'สถานะใหม่ต้องเป็น OK, WARN, ALERT หรือ INVALID');
    }
    if (!isReasonAllowed(reason)) {
      return apiError(400, 'G8_REASON_TOO_SHORT', `เหตุผลต้องยาวอย่างน้อย ${MIN_REASON_LENGTH} ตัวอักษร`);
    }

    const c = await pool().connect();
    try {
      await c.query('BEGIN');
      const r = await c.query<{ status: string; original_status: string | null }>(
        `SELECT status, original_status FROM items WHERE id = $1 FOR UPDATE`,
        [id],
      );
      const item = r.rows[0];
      if (!item) {
        await c.query('ROLLBACK');
        return apiError(404, 'NOT_FOUND', 'ไม่พบรายการ');
      }
      if (!(STATUSES as readonly string[]).includes(item.status)) {
        await c.query('ROLLBACK');
        return apiError(409, 'NOT_FINAL', `แก้ได้เฉพาะรายการที่มีสถานะ OK, WARN, ALERT หรือ INVALID (ตอนนี้ ${item.status})`);
      }
      if (item.status === status) {
        await c.query('ROLLBACK');
        return apiError(400, 'SAME_STATUS', 'สถานะใหม่ต้องต่างจากสถานะปัจจุบัน');
      }
      const o = await c.query<{ id: string; edited_at: Date }>(
        `INSERT INTO overrides (item_id, edited_by, status_before, status_after, reason)
         VALUES ($1, $2, $3, $4, $5) RETURNING id, edited_at`,
        [id, a.user.id, item.status, status, reason.trim()],
      );
      await c.query(`UPDATE items SET status = $2 WHERE id = $1`, [id, status]);
      await c.query('COMMIT');
      return json({
        item: { id, status: status as Status, original_status: item.original_status },
        override: {
          id: o.rows[0].id,
          status_before: item.status,
          status_after: status,
          reason: reason.trim(),
          edited_by: a.user.username,
          edited_at: o.rows[0].edited_at,
        },
      });
    } catch (e) {
      await c.query('ROLLBACK').catch(() => undefined);
      throw e;
    } finally {
      c.release();
    }
  } catch (e) {
    return serverError('items/override POST', e);
  }
}

export async function GET(req: NextRequest, ctx: Ctx) {
  try {
    const a = await requirePermission(req, 'override');
    if (a.res) return a.res;
    const { id } = await ctx.params;
    if (!isUuid(id)) return apiError(404, 'NOT_FOUND', 'ไม่พบรายการ');
    const r = await pool().query(
      `SELECT o.id, o.status_before, o.status_after, o.reason, o.edited_at, u.username AS edited_by
         FROM overrides o JOIN users u ON u.id = o.edited_by
        WHERE o.item_id = $1 ORDER BY o.edited_at, o.id`,
      [id],
    );
    return json({ overrides: r.rows });
  } catch (e) {
    return serverError('items/override GET', e);
  }
}
