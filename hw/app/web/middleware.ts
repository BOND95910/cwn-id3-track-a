/**
 * Page guard (G12 · V14): every page except /login needs a session cookie, otherwise → /login.
 * Runs on the edge runtime, so it only checks that the cookie exists; each page then validates the
 * session in the database and its role (components/server/session.ts requirePage), and every API
 * route calls requirePermission() (401/403).
 * /api/* is excluded by the matcher so the up-to-150 MB multipart body of POST /api/submit is not
 * buffered or cut by middleware.
 */
import { NextResponse, type NextRequest } from 'next/server';
import { SESSION_COOKIE } from './lib/session-cookie';

const PUBLIC_PAGES = new Set(['/login']);

export function middleware(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  if (pathname.startsWith('/api/')) return NextResponse.next();
  if (PUBLIC_PAGES.has(pathname)) return NextResponse.next();
  if (req.cookies.get(SESSION_COOKIE)?.value) return NextResponse.next();
  const url = req.nextUrl.clone();
  url.pathname = '/login';
  url.search = '';
  if (pathname !== '/') url.searchParams.set('next', `${pathname}${search}`);
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ['/((?!api/|_next/static|_next/image|favicon\\.ico|robots\\.txt).*)'],
};
