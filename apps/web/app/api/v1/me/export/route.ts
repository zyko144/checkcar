import { NextResponse, type NextRequest } from 'next/server';
import { requestSupabase } from '@/server/auth';
import { buildExport } from '@/server/gdpr';
import { log, reason } from '@/server/log';

export const runtime = 'nodejs';

/** Export RGPD immédiat (droit d'accès et de portabilité) : JSON des données de l'appelant. */
export async function GET(req: NextRequest) {
  const caller = await requestSupabase(req);
  if (!caller) return NextResponse.json({ error: 'not_authenticated' }, { status: 401 });
  try {
    const data = await buildExport(caller.sb, caller.userId);
    log('info', 'gdpr.export', { cases: data.vehicle_cases.length });
    return new NextResponse(JSON.stringify(data, null, 2), {
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Disposition': `attachment; filename="checkcar-export-${new Date().toISOString().slice(0, 10)}.json"`,
        'Cache-Control': 'no-store',
      },
    });
  } catch (e) {
    log('error', 'gdpr.export_failed', { reason: reason(e) });
    return NextResponse.json({ error: 'export_failed' }, { status: 500 });
  }
}
