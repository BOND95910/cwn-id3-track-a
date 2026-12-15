'use client';

// report-date (<input type="date">): changing the date reloads /report?date=YYYY-MM-DD (server render).
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

export default function ReportDateInput({ date }: { date: string }) {
  const router = useRouter();
  const [value, setValue] = useState(date);
  useEffect(() => setValue(date), [date]);
  return (
    <form method="GET" action="/report" className="flex items-center gap-2">
      <label className="text-sm font-semibold" htmlFor="report-date">
        วันที่
      </label>
      <input
        id="report-date"
        data-testid="report-date"
        type="date"
        name="date"
        value={value}
        onChange={(e) => {
          const v = e.target.value;
          setValue(v);
          if (/^\d{4}-\d{2}-\d{2}$/.test(v)) router.push(`/report?date=${v}`);
        }}
        className="rounded border border-slate-300 px-3 py-1.5"
      />
      <noscript>
        <button type="submit">แสดง</button>
      </noscript>
    </form>
  );
}
