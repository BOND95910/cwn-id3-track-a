// GET /api/auth/me → 200 {user, permissions} · 401 without a session (FR-01)
import type { NextRequest } from 'next/server';
import { PERMISSIONS, can, getSessionUser, publicUser, type Permission } from '@/lib/auth';
import { apiError, json, serverError } from '@/lib/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const user = await getSessionUser(req);
    if (!user) return apiError(401, 'UNAUTHENTICATED', 'กรุณาเข้าสู่ระบบ');
    const permissions = (Object.keys(PERMISSIONS) as Permission[]).filter((p) => can(user, p));
    return json({ user: publicUser(user), permissions });
  } catch (e) {
    return serverError('auth/me GET', e);
  }
}
