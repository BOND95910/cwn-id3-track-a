// /submit — staff only (G12). Limits in the hint come from lib/rules.ts (server), never hard-coded.
import SubmitForm from '@/components/SubmitForm';
import { requirePage } from '@/components/server/session';
import { MAX_BATCH_SIZE, MAX_FILE_BYTES, MAX_URGENT_BATCH, MIN_BATCH_SIZE } from '@/lib/rules';

export const dynamic = 'force-dynamic';

export default async function SubmitPage() {
  const user = await requirePage('submit', '/submit');
  const hint =
    `ชุดปกติ ${MIN_BATCH_SIZE}–${MAX_BATCH_SIZE} ภาพ · ชุดด่วนไม่เกิน ${MAX_URGENT_BATCH} ภาพ · ` +
    `ไฟล์ละไม่เกิน ${MAX_FILE_BYTES.toLocaleString('en-US')} ไบต์ · ผิดข้อใดข้อหนึ่งจะไม่บันทึกทั้งชุด`;
  return (
    <div className="max-w-2xl space-y-4">
      <h1 className="text-2xl font-bold">ส่งภาพตู้แช่</h1>
      <p className="text-sm text-slate-600">หน่วยงาน {user.unit_code}</p>
      <div className="rounded-lg border border-slate-200 bg-white p-6 shadow-sm">
        <SubmitForm hint={hint} />
      </div>
    </div>
  );
}
