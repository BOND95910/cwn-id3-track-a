'use client';

/**
 * /submit form: submit-files (input file multiple) · submit-urgent (checkbox) · submit-send · submit-error.
 * No limit is checked here (DESIGN §6.1: every ceiling lives in lib/rules.ts on the server, so BUG_MODE
 * shows through the UI); the server answers 201 / 400 / 429 and its `message` is shown in submit-error.
 */
import { useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';

type Ok = { batch_id: string; count: number; urgent: boolean; unit: string };

export default function SubmitForm({ hint }: { hint: string }) {
  const formRef = useRef<HTMLFormElement>(null);
  const [error, setError] = useState<{ code: string; message: string; status: number } | null>(null);
  const [ok, setOk] = useState<Ok | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const input = form.elements.namedItem('files[]') as HTMLInputElement | null;
    const urgent = (form.elements.namedItem('urgent') as HTMLInputElement | null)?.checked ?? false;
    const fd = new FormData();
    for (const f of Array.from(input?.files ?? [])) fd.append('files[]', f, f.name);
    fd.append('urgent', urgent ? 'true' : 'false');
    setBusy(true);
    setError(null);
    setOk(null);
    try {
      const res = await fetch('/api/submit', { method: 'POST', body: fd, credentials: 'same-origin' });
      const body = (await res.json().catch(() => null)) as
        | (Partial<Ok> & { error?: string; message?: string; retry_after?: number })
        | null;
      if (res.status === 201 && body?.batch_id) {
        setOk({ batch_id: body.batch_id, count: body.count ?? 0, urgent: !!body.urgent, unit: body.unit ?? '' });
        formRef.current?.reset();
      } else {
        let message = body?.message ?? `ส่งงานไม่สำเร็จ (HTTP ${res.status})`;
        const ra = res.headers.get('Retry-After') ?? (body?.retry_after != null ? String(body.retry_after) : null);
        if (res.status === 429 && ra && !message.includes(ra)) message += ` (Retry-After: ${ra} วินาที)`;
        setError({ code: body?.error ?? `HTTP_${res.status}`, message, status: res.status });
      }
    } catch {
      setError({ code: 'NETWORK', message: 'เชื่อมต่อระบบไม่ได้ กรุณาลองใหม่', status: 0 });
    }
    setBusy(false);
  }

  return (
    <form ref={formRef} onSubmit={onSubmit} noValidate className="space-y-4">
      <label className="block space-y-1">
        <span className="text-sm font-semibold">ภาพตู้แช่ (JPG/PNG)</span>
        <input
          data-testid="submit-files"
          type="file"
          name="files[]"
          multiple
          accept="image/jpeg,image/png,.jpg,.jpeg,.png"
          className="block w-full rounded border border-slate-300 bg-white px-3 py-2 text-sm"
        />
        <span className="block text-xs text-slate-500">{hint}</span>
      </label>
      <label className="flex items-center gap-2 text-sm">
        <input data-testid="submit-urgent" type="checkbox" name="urgent" value="true" className="h-4 w-4" />
        ชุดด่วน (urgent)
      </label>
      {error && (
        <p
          data-testid="submit-error"
          data-error={error.code}
          data-http-status={error.status}
          role="alert"
          className="rounded bg-red-50 px-3 py-2 text-sm text-red-700"
        >
          {error.message}
        </p>
      )}
      {ok && (
        <p
          data-testid="submit-ok"
          data-batch-id={ok.batch_id}
          data-count={ok.count}
          data-urgent={ok.urgent ? 'true' : 'false'}
          role="status"
          className="rounded bg-emerald-50 px-3 py-2 text-sm text-emerald-800"
        >
          ส่งแล้ว {ok.count} ภาพ{ok.urgent ? ' (ด่วน)' : ''} · หน่วยงาน {ok.unit} · ชุด {ok.batch_id} ·{' '}
          <Link href="/results" className="underline">
            ดูผล
          </Link>
        </p>
      )}
      <button
        data-testid="submit-send"
        type="submit"
        disabled={busy}
        className="rounded bg-sky-700 px-5 py-2 font-semibold text-white hover:bg-sky-800 disabled:opacity-60"
      >
        {busy ? 'กำลังส่ง…' : 'ส่งงาน'}
      </button>
    </form>
  );
}
