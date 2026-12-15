/** node-only boot (imported from instrumentation.ts when NEXT_RUNTIME === 'nodejs'): migrate + seed → startDispatcher */
import { pool } from './lib/db';
import { migrateAndSeed } from './db/seed';
import { startDispatcher } from './dispatcher';

export function boot(): void {
  const g = globalThis as unknown as { __coolercheckBoot?: boolean };
  if (g.__coolercheckBoot) return;
  g.__coolercheckBoot = true;
  void (async () => {
    for (let attempt = 1; ; attempt++) {
      try {
        await migrateAndSeed(pool());
        console.log(JSON.stringify({ boot: 'migrate+seed ok', attempt }));
        break;
      } catch (e) {
        console.error(`[boot] migrate/seed attempt ${attempt} failed:`, e instanceof Error ? e.message : e);
        await new Promise((r) => setTimeout(r, Math.min(5000, 500 * attempt)));
      }
    }
    startDispatcher();
    console.log(JSON.stringify({ boot: 'dispatcher started', ai_mode: process.env.AI_MODE ?? 'mock' }));
  })();
}
