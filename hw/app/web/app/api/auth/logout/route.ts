// POST /api/auth/logout → deletes the session row and clears the cookie (FR-01)
import type { NextRequest } from 'next/server';
import { clearSessionCookie, destroySession, readSessionToken } from '@/lib/auth';
import { json, serverError } from '@/lib/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const token = readSessionToken(req);
    if (token) await destroySession(token);
    const res = json({ ok: true });
    clearSessionCookie(res);
    return res;
  } catch (e) {
    return serverError('auth/logout POST', e);
  }
}
