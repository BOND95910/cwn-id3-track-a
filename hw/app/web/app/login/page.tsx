// /login — login-username · login-password · login-submit · login-error (DESIGN §7 ส่วนที่ 4)
import { redirect } from 'next/navigation';
import LoginForm from '@/components/LoginForm';
import { safeNextPath } from '@/components/home-path';
import { currentUser, homePathFor } from '@/components/server/session';

export const dynamic = 'force-dynamic';

type SP = Promise<Record<string, string | string[] | undefined>>;

export default async function LoginPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const next = safeNextPath(sp.next);
  const denied = safeNextPath(sp.denied);
  const user = await currentUser();
  // a logged-in user is sent on, except when they were just refused a page (G12): then show why
  if (user && !denied) redirect(next ?? homePathFor(user));

  return (
    <div className="mx-auto mt-10 max-w-md rounded-lg border border-slate-200 bg-white p-8 shadow">
      <h1 className="mb-1 text-2xl font-bold">เข้าสู่ระบบ CoolerCheck</h1>
      <p className="mb-6 text-sm text-slate-500">ตรวจตู้แช่น้ำอัดลมด้วย AI</p>
      {denied && (
        <p data-testid="access-denied" data-path={denied} role="alert" className="mb-4 rounded bg-amber-50 px-3 py-2 text-sm text-amber-800">
          403 · {user ? `บัญชี ${user.username}` : 'บัญชีนี้'} ไม่มีสิทธิ์เปิด {denied} กรุณาเข้าสู่ระบบด้วยบัญชีที่มีสิทธิ์
        </p>
      )}
      <LoginForm next={denied ? null : next} />
    </div>
  );
}
