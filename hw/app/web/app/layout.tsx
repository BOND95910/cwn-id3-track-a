import './globals.css';
import type { ReactNode } from 'react';
import NavBar from '@/components/NavBar';
import BuildStamp from '@/components/BuildStamp';
import { currentUser } from '@/components/server/session';

export const metadata = { title: 'CoolerCheck', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

export default async function RootLayout({ children }: { children: ReactNode }) {
  const user = await currentUser();
  return (
    <html lang="th">
      <body className="flex min-h-screen flex-col bg-slate-100 text-slate-900">
        <NavBar user={user} />
        <main className="mx-auto w-full max-w-[1400px] flex-1 px-4 py-6">{children}</main>
        <BuildStamp />
      </body>
    </html>
  );
}
