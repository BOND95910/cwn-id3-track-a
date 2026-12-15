'use client';

import { useState, type FormEvent } from 'react';
import { homePathForRole } from '@/components/home-path';

export default function LoginForm({ next }: { next: string | null }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ username, password }),
      });
      const body = (await res.json().catch(() => null)) as
        | { message?: string; user?: { role?: string } }
        | null;
      if (res.ok) {
        window.location.assign(next ?? homePathForRole(body?.user?.role));
        return;
      }
      setError(body?.message ?? 'เข้าสู่ระบบไม่สำเร็จ');
    } catch {
      setError('เชื่อมต่อระบบไม่ได้ กรุณาลองใหม่');
    }
    setBusy(false);
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      <label className="block space-y-1">
        <span className="text-sm font-semibold">ชื่อผู้ใช้</span>
        <input
          data-testid="login-username"
          name="username"
          type="text"
          autoComplete="username"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          className="w-full rounded border border-slate-300 px-3 py-2"
        />
      </label>
      <label className="block space-y-1">
        <span className="text-sm font-semibold">รหัสผ่าน</span>
        <input
          data-testid="login-password"
          name="password"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="w-full rounded border border-slate-300 px-3 py-2"
        />
      </label>
      {error && (
        <p data-testid="login-error" role="alert" className="rounded bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      )}
      <button
        data-testid="login-submit"
        type="submit"
        disabled={busy}
        className="w-full rounded bg-sky-700 py-2 font-semibold text-white hover:bg-sky-800 disabled:opacity-60"
      >
        {busy ? 'กำลังเข้าสู่ระบบ…' : 'เข้าสู่ระบบ'}
      </button>
    </form>
  );
}
