/**
 * Login, sessions and RBAC (FR-01 · FR-10 · G12 · NFR-05).
 * - passwords: argon2 hashes in users.password_hash (seeded by db/seed.ts)
 * - session token: 256 random bits in an HttpOnly + SameSite=Lax cookie; DB keeps SHA-256(token) only
 */
import { createHash, randomBytes } from 'node:crypto';
import { hash as argonHash, verify as argonVerify } from '@node-rs/argon2';
import type { NextRequest, NextResponse } from 'next/server';
import { pool } from './db';
import { apiError } from './http';
import { SESSION_COOKIE, SESSION_COOKIE_OPTIONS, SESSION_TTL_SECONDS } from './session-cookie';

export type Role = 'staff' | 'reviewer' | 'admin';

export type SessionUser = {
  id: number;
  username: string;
  role: Role;
  unit_code: string | null;
};

/**
 * G12 matrix. staff: submit + own-unit results · reviewer: all results, override, report ·
 * admin: telemetry only.
 */
export type Permission = 'submit' | 'results' | 'override' | 'report' | 'telemetry';

export const PERMISSIONS: Readonly<Record<Permission, readonly Role[]>> = {
  submit: ['staff'],
  results: ['staff', 'reviewer'],
  override: ['reviewer'],
  report: ['reviewer'],
  telemetry: ['admin'],
};

export function can(user: Pick<SessionUser, 'role'> | null, p: Permission): boolean {
  return !!user && PERMISSIONS[p].includes(user.role);
}

/** unit filter for result queries: staff → own unit, everyone else allowed → null (all units). */
export function unitScope(user: SessionUser): string | null {
  return user.role === 'staff' ? (user.unit_code ?? '__none__') : null;
}

export function hashToken(token: string): string {
  return createHash('sha256').update(token, 'utf8').digest('hex');
}

let dummyHash: Promise<string> | null = null;
function getDummyHash(): Promise<string> {
  return (dummyHash ??= argonHash(randomBytes(16).toString('hex')));
}

async function verifyPassword(stored: string | null, password: string): Promise<boolean> {
  // always run one verification so an unknown user and a wrong password take similar time
  const target = stored && stored.startsWith('$argon2') ? stored : await getDummyHash();
  let ok = false;
  try {
    ok = await argonVerify(target, password);
  } catch {
    ok = false;
  }
  return ok && target === stored;
}

/** username + password → user, or null (same result for unknown user and wrong password). */
export async function authenticate(username: unknown, password: unknown): Promise<SessionUser | null> {
  if (typeof username !== 'string' || typeof password !== 'string') return null;
  if (username.length === 0 || username.length > 100 || password.length === 0 || password.length > 1024) {
    await verifyPassword(null, 'x');
    return null;
  }
  const r = await pool().query<SessionUser & { password_hash: string }>(
    `SELECT id, username, role, unit_code, password_hash FROM users WHERE username = $1`,
    [username.trim()],
  );
  const row = r.rows[0];
  const ok = await verifyPassword(row?.password_hash ?? null, password);
  if (!row || !ok) return null;
  return { id: row.id, username: row.username, role: row.role, unit_code: row.unit_code };
}

/** Create a session row; returns the raw token (only its hash is stored). */
export async function createSession(userId: number): Promise<string> {
  const token = randomBytes(32).toString('base64url');
  await pool().query(`DELETE FROM sessions WHERE expires_at < now()`);
  await pool().query(
    `INSERT INTO sessions (token_hash, user_id, expires_at)
     VALUES ($1, $2, now() + make_interval(secs => $3))`,
    [hashToken(token), userId, SESSION_TTL_SECONDS],
  );
  return token;
}

export function readSessionToken(req: Pick<NextRequest, 'cookies'>): string | null {
  const v = req.cookies.get(SESSION_COOKIE)?.value;
  return v && v.length >= 32 && v.length <= 128 ? v : null;
}

/** Resolve the user of a raw session token (also usable from server components via cookies()). */
export async function userFromToken(token: string | null | undefined): Promise<SessionUser | null> {
  if (!token || token.length < 32 || token.length > 128) return null;
  const r = await pool().query<SessionUser>(
    `SELECT u.id, u.username, u.role, u.unit_code
       FROM sessions s JOIN users u ON u.id = s.user_id
      WHERE s.token_hash = $1 AND s.expires_at > now()`,
    [hashToken(token)],
  );
  return r.rows[0] ?? null;
}

export function getSessionUser(req: Pick<NextRequest, 'cookies'>): Promise<SessionUser | null> {
  return userFromToken(readSessionToken(req));
}

export async function destroySession(token: string): Promise<void> {
  await pool().query(`DELETE FROM sessions WHERE token_hash = $1`, [hashToken(token)]);
}

export function setSessionCookie(res: NextResponse, token: string): void {
  res.cookies.set(SESSION_COOKIE, token, { ...SESSION_COOKIE_OPTIONS, maxAge: SESSION_TTL_SECONDS });
}

export function clearSessionCookie(res: NextResponse): void {
  res.cookies.set(SESSION_COOKIE, '', { ...SESSION_COOKIE_OPTIONS, maxAge: 0 });
}

export type Access = { user: SessionUser; res?: undefined } | { user?: undefined; res: NextResponse };

/** API guard: 401 without a valid session, 403 when the role lacks the permission (G12). */
export async function requirePermission(req: Pick<NextRequest, 'cookies'>, p: Permission): Promise<Access> {
  const user = await getSessionUser(req);
  if (!user) return { res: apiError(401, 'UNAUTHENTICATED', 'กรุณาเข้าสู่ระบบ') };
  if (!can(user, p)) return { res: apiError(403, 'FORBIDDEN', 'ไม่มีสิทธิ์ใช้งานส่วนนี้') };
  return { user };
}

export function publicUser(u: SessionUser) {
  return { id: u.id, username: u.username, role: u.role, unit_code: u.unit_code };
}
