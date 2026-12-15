// /telemetry — admin only (FR-09 · G12): telemetry-pending + upstream-row per upstream (DESIGN §6.5)
import TelemetryLive from '@/components/TelemetryLive';
import { requirePage } from '@/components/server/session';
import { getTelemetry } from '@/lib/telemetry';

export const dynamic = 'force-dynamic';

export default async function TelemetryPage() {
  await requirePage('telemetry', '/telemetry');
  const t = await getTelemetry();
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">สถานะระบบ</h1>
      <p className="text-sm text-slate-600">
        AI_MODE={process.env.AI_MODE || 'mock'} · upstream เป็น down เมื่อคำขอล่าสุดล้มเหลว หรือเงียบเกิน 30 วินาทีขณะที่ upstream อื่นยังตอบ
      </p>
      <TelemetryLive initial={t} />
    </div>
  );
}
