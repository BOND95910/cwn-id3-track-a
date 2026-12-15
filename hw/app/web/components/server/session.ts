/**
 * Session helpers for Server Components (G12 · FR-01 · FR-10).
 * The session is resolved on the server from the HttpOnly cookie via lib/auth; permissions come
 * only from can() in lib/auth (the same matrix the API routes use).
 * - no session            → redirect /login?next=<page>
 * - session, wrong role   → redirect /login?denied=<page> (the login page explains and offers another account)
 */
import { cache } from 'react';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { can, userFromToken, type Permission, type SessionUser } from '@/lib/auth';
import { SESSION_COOKIE } from '@/lib/session-cookie';
import { homePathForRole } from '@/components/home-path';

/** Logged-in user of the current request, or null (cached per request; null if the DB is not ready). */
export const currentUser = cache(async (): Promise<SessionUser | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  try {
    return await userFromToken(token);
  } catch {
    return null;
  }
});

/** Page guard: the user must be logged in AND hold permission p. */
export async function requirePage(p: Permission, path: string): Promise<SessionUser> {
  const user = await currentUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(path)}`);
  if (!can(user, p)) redirect(`/login?denied=${encodeURIComponent(path)}`);
  return user;
}

export function homePathFor(user: SessionUser): string {
  return homePathForRole(user.role);
}

export function menuFor(user: SessionUser | null) {
  return {
    submit: can(user, 'submit'),
    results: can(user, 'results'),
    report: can(user, 'report'),
    telemetry: can(user, 'telemetry'),
  };
}
