// GET /api/telemetry — admin only (FR-09 · G12): pending (normal QUEUED + PROCESSING) + upstream rows
import type { NextRequest } from 'next/server';
import { requirePermission } from '@/lib/auth';
import { json, serverError } from '@/lib/http';
import { getTelemetry } from '@/lib/telemetry';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const a = await requirePermission(req, 'telemetry');
    if (a.res) return a.res;
    return json(await getTelemetry());
  } catch (e) {
    return serverError('telemetry GET', e);
  }
}
