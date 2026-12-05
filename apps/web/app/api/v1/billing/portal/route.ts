import { log, reason } from '@/server/log';
import { NextResponse, type NextRequest } from 'next/server';
import { requestSupabase, serviceSupabase } from '@/server/auth';
import { getBillingProvider } from '@/server/billing';

export const runtime = 'nodejs';
const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

/** Portail client Stripe (moyens de paiement, factures, résiliation). */
export async function POST(req: NextRequest) {
  const caller = await requestSupabase(req);
  if (!caller) return fail('not_authenticated', 401);
  const admin = serviceSupabase();
  const provider = admin && (await getBillingProvider(admin));
  if (!provider) return fail('billing_not_configured', 503);
  const { organization_id } = (await req.json().catch(() => ({}))) as { organization_id?: string };
  // lecture avec les droits de l'appelant : on ne trouve que ses propres abonnements
  let q = caller.sb
    .from('subscriptions')
    .select('provider_customer_id')
    .eq('provider', 'stripe')
    .not('provider_customer_id', 'is', null)
    .order('updated_at', { ascending: false })
    .limit(1);
  q = organization_id ? q.eq('organization_id', organization_id) : q.eq('user_id', caller.userId);
  const { data } = await q.maybeSingle();
  if (!data?.provider_customer_id) return fail('no_subscription', 404);
  const back = organization_id ? '/pro/billing' : '/settings/billing';
  try {
    const r = await provider.createPortal({
      customerId: data.provider_customer_id,
      returnUrl: `${req.nextUrl.origin}${back}`,
    });
    return NextResponse.json({ url: r?.url });
  } catch (e) {
    log('error', 'billing.portal_failed', { reason: reason(e) });
    return fail('billing_failed', 502);
  }
}
