/** /results data (FR-06): every visible item, newest first, no paging. unit = null → all units. */
import { pool } from './db';

export type ResultRow = {
  id: string;
  batch_id: string;
  item: string; // original file name → data-item
  unit: string;
  urgent: boolean;
  status: string;
  original_status: string | null;
  seq: number | null;
  attempts: number;
  upstream: string | null;
  request_id: string | null;
  cola: number | null;
  fanta: number | null;
  sprite: number | null;
  total: number | null;
  submit_date: string;
  created_at: Date;
  finished_at: Date | null;
  last_error: string | null;
  overridden: boolean;
};

export const RESULT_FILTERS = ['QUEUED', 'PROCESSING', 'OK', 'WARN', 'ALERT', 'INVALID', 'ERROR'] as const;

export async function listResults(unit: string | null, status: string | null = null): Promise<ResultRow[]> {
  const r = await pool().query<ResultRow>(
    `SELECT i.id, i.batch_id, i.original_filename AS item, i.unit_code AS unit, i.urgent,
            i.status, i.original_status, i.seq, i.attempts,
            i.x_upstream AS upstream, i.x_request_id AS request_id,
            i.cnt_cola AS cola, i.cnt_fanta AS fanta, i.cnt_sprite AS sprite,
            CASE WHEN i.cnt_cola IS NULL THEN NULL ELSE i.cnt_cola + i.cnt_fanta + i.cnt_sprite END AS total,
            to_char(i.submit_date, 'YYYY-MM-DD') AS submit_date,
            i.created_at, i.finished_at, i.last_error,
            EXISTS (SELECT 1 FROM overrides o WHERE o.item_id = i.id) AS overridden
       FROM items i
      WHERE ($1::text IS NULL OR i.unit_code = $1)
        AND ($2::text IS NULL OR i.status = $2)
      ORDER BY i.created_at DESC, i.enqueue_order DESC`,
    [unit, status],
  );
  return r.rows;
}
