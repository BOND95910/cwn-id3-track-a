/** Session cookie name and attributes (edge-safe: used by lib/auth.ts and middleware.ts). FR-01 · NFR-05 */
export const SESSION_COOKIE = 'cc_session';
/** Session lifetime: 12 hours. */
export const SESSION_TTL_SECONDS = 12 * 60 * 60;

export const SESSION_COOKIE_OPTIONS = {
  httpOnly: true,
  // the mock-mode site runs on plain http://127.0.0.1:3430 · set COOKIE_SECURE=1 behind HTTPS
  secure: process.env.COOKIE_SECURE === '1',
  sameSite: 'lax' as const,
  path: '/',
};
