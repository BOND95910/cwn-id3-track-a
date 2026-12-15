// POST /api/auth/login {username, password} (JSON or form) → 200 + HttpOnly session cookie · 401 (FR-01)
import type { NextRequest } from 'next/server';
import { authenticate, createSession, publicUser, setSessionCookie } from '@/lib/auth';
import { apiError, json, readBody, serverError } from '@/lib/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const body = await readBody(req);
    if (!body) return apiError(400, 'BAD_REQUEST', 'รูปแบบคำขอไม่ถูกต้อง');
    const user = await authenticate(body.username, body.password);
    if (!user) return apiError(401, 'INVALID_CREDENTIALS', 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง');
    const token = await createSession(user.id);
    const res = json({ user: publicUser(user) });
    setSessionCookie(res, token);
    return res;
  } catch (e) {
    return serverError('auth/login POST', e);
  }
}
