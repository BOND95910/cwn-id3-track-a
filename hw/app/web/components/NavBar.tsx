// Top bar of every page. Server Component: menu entries follow can() in lib/auth (G12).
import Link from 'next/link';
import type { SessionUser } from '@/lib/auth';
import { menuFor } from '@/components/server/session';
import LogoutButton from '@/components/LogoutButton';

const ROLE_LABELS: Record<string, string> = {
  staff: 'ผู้ส่งงาน',
  reviewer: 'ผู้ตรวจทาน',
  admin: 'ผู้ดูแลระบบ',
};

const linkCls = 'rounded px-3 py-1.5 text-sm text-slate-100 hover:bg-white/10';

export default function NavBar({ user }: { user: SessionUser | null }) {
  const m = menuFor(user);
  return (
    <header className="bg-slate-900 text-white shadow">
      <div className="mx-auto flex max-w-[1400px] flex-wrap items-center gap-3 px-4 py-3">
        <Link href="/" className="text-lg font-bold">
          CoolerCheck
        </Link>
        {user && (
          <nav className="flex flex-wrap items-center gap-1">
            {m.submit && (
              <Link href="/submit" data-testid="nav-submit" className={linkCls}>
                ส่งงาน
              </Link>
            )}
            {m.results && (
              <Link href="/results" data-testid="nav-results" className={linkCls}>
                ผล
              </Link>
            )}
            {m.report && (
              <Link href="/report" data-testid="nav-report" className={linkCls}>
                รายงานรายวัน
              </Link>
            )}
            {m.telemetry && (
              <Link href="/telemetry" data-testid="nav-telemetry" className={linkCls}>
                สถานะระบบ
              </Link>
            )}
          </nav>
        )}
        <div className="ml-auto flex items-center gap-3 text-xs">
          {user ? (
            <>
              <span data-testid="nav-user" data-username={user.username} data-role={user.role} data-unit={user.unit_code ?? ''}>
                {user.username} · {ROLE_LABELS[user.role] ?? user.role} · {user.unit_code ?? 'ทุกหน่วยงาน'}
              </span>
              <LogoutButton />
            </>
          ) : (
            <Link href="/login" className={linkCls}>
              เข้าสู่ระบบ
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
