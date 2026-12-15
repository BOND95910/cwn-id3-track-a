/**
 * Next.js boot hook (B13 · DESIGN §7 ส่วนที่ 1): migrate + seed อัตโนมัติ แล้วเริ่ม Dispatcher ใน process เดียวกับ web
 * ไม่บล็อกการเปิด server: /api/health ตอบ 503 จนกว่า dispatcher_state พร้อม แล้วจึงตอบ 200
 */
export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    const { boot } = await import('./instrumentation-node');
    boot();
  }
}
