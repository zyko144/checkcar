import { log } from '@/server/log';
import { NextResponse, type NextRequest } from 'next/server';
import { serviceSupabase } from '@/server/auth';
import { getBillingProvider } from '@/server/billing';

export const runtime = 'nodejs';

/** Webhook Stripe : signature vérifiée, événement appliqué une seule fois (idempotence en base). */
export async function POST(req: NextRequest) {
  const admin = serviceSupabase();
  const provider = admin && (await getBillingProvider(admin));
  if (!admin || !provider)
    return NextResponse.json({ error: 'billing_not_configured' }, { status: 503 });
  const raw = await req.text();
  let evt;
  try {
    evt = await provider.verifyWebhook(raw, req.headers);
  } catch (e) {
    log('warn', 'billing.webhook_rejected', { reason: (e as { code?: string }).code ?? 'invalid' });
    return NextResponse.json({ error: 'invalid_signature' }, { status: 400 });
  }
  if (!evt.data) return NextResponse.json({ received: true, outcome: 'ignored' });
  const { data, error } = await admin.rpc('apply_billing_event', {
    p_provider: 'stripe',
    p_event_id: evt.id,
    p_type: evt.type,
    p_data: evt.data,
  });
  if (error) {
    log('error', 'billing.webhook_apply_failed', {
      event: evt.id,
      type: evt.type,
      reason: error.message,
    });
    return NextResponse.json({ error: 'apply_failed' }, { status: 500 }); // Stripe réessaiera
  }
  return NextResponse.json({ received: true, outcome: data });
}
