/** First page after login, by role (pure: safe in client and server code). */
export function homePathForRole(role: string | null | undefined): string {
  if (role === 'staff') return '/submit';
  if (role === 'reviewer') return '/results';
  if (role === 'admin') return '/telemetry';
  return '/login';
}

/** Only allow a relative in-app page path as the post-login target (no open redirect). */
export function safeNextPath(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  if (!raw.startsWith('/') || raw.startsWith('//') || raw.startsWith('/\\')) return null;
  if (raw.startsWith('/login') || raw.startsWith('/api/')) return null;
  return raw;
}
