/** Test API guard (FR-12 · NFR-05): ENABLE_TEST_API=1 else 404 · X-Test-Key must equal TEST_KEY else 403. */
import { timingSafeEqual } from 'node:crypto';
import type { NextResponse } from 'next/server';
import { apiError } from './http';

export function testApiGuard(req: Request): NextResponse | null {
  if (process.env.ENABLE_TEST_API?.trim() !== '1') return apiError(404, 'NOT_FOUND', 'Not found');
  const expected = process.env.TEST_KEY ?? '';
  const got = req.headers.get('x-test-key') ?? '';
  const a = Buffer.from(got, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (!expected || a.length !== b.length || !timingSafeEqual(a, b)) {
    return apiError(403, 'FORBIDDEN', 'X-Test-Key ไม่ถูกต้อง');
  }
  return null;
}
