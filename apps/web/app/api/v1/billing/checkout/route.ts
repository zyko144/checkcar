import { log, reason } from '@/server/log';
import { NextResponse, type NextRequest } from 'next/server';
import { requestSupabase, serviceSupabase } from '@/server/auth';
import { billingMode, getBillingProvider } from '@/server/billing';

export const runtime = 'nodejs';
import { paymentsEnabled } from '@/lib/beta';

const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

/** Démarre un paiement. Aucun droit n'est accordé ici : seuls les webhooks vérifiés activent l'abonnement. */
export async function POST(req: NextRequest) {
  const caller = await requestSupabase(req);
  if (!caller) return fail('not_authenticated', 401);
  if (!paymentsEnabled()) return fail('payments_disabled', 503);
  const mode = billingMode();
  const admin = serviceSupabase();
  if (!mode || !admin) return fail('billing_not_configured', 503);

  const body = (await req.json().catch(() => ({}))) as {
    plan_id?: string;
    organization_id?: string | null;
  };
  const orgId = body.organization_id || null;
  const { data: plan } = await admin
    .from('plans')
    .select('id, audience, stripe_price_id, is_public')
    .eq('id', body.plan_id ?? '')
    .maybeSingle();
  if (!plan || !plan.is_public || plan.id === 'free') return fail('invalid_plan', 400);
  if ((plan.audience === 'organization') !== !!orgId) return fail('invalid_plan', 400);
  if (orgId) {
    // seuls owner/admin gèrent la facturation (vérifié avec les droits de l'appelant)
    const { data: m } = await caller.sb
      .from('organization_members')
      .select('role')
      .eq('organization_id', orgId)
      .eq('user_id', caller.userId)
      .eq('status', 'active')
      .maybeSingle();
    if (!m || !['owner', 'admin'].includes(m.role)) return fail('forbidden', 403);
    const { data: verified } = await admin.rpc('org_is_verified', { p_org: orgId });
    if (!verified) return fail('org_not_verified', 403);
  }
  const origin = req.nextUrl.origin;
  const back = orgId ? '/pro/billing' : '/settings/billing';

  if (mode === 'mock') {
    // Mode test (jamais en production) : simule l'événement que Stripe enverrait, par le même chemin serveur.
    const id = `mock_${crypto.randomUUID()}`;
    await admin.rpc('apply_billing_event', {
      p_provider: 'mock',
      p_event_id: `evt_${id}`,
      p_type: 'customer.subscription.created',
      p_data: {
        kind: 'subscription',
        subscription_id: id,
        status: 'active',
        plan_id: plan.id,
        period_end: new Date(Date.now() + 30 * 864e5).toISOString(),
        user_id: orgId ? null : caller.userId,
        organization_id: orgId,
      },
    });
    return NextResponse.json({
      url: `${origin}/billing/success?mock=1&back=${encodeURIComponent(back)}`,
    });
  }

  const provider = await getBillingProvider(admin);
  const { data: u } = await caller.sb.auth.getUser();
  try {
    const { url } = await provider!.createCheckout({
      owner: { userId: caller.userId, organizationId: orgId },
      planId: plan.id,
      priceId: plan.stripe_price_id,
      email: u.user?.email ?? '',
      successUrl: `${origin}/billing/success?back=${encodeURIComponent(back)}`,
      cancelUrl: `${origin}/billing/cancel?back=${encodeURIComponent(back)}`,
    });
    return NextResponse.json({ url });
  } catch (e) {
    log('error', 'billing.checkout_failed', { reason: reason(e) });
    return fail((e as { code?: string }).code ?? 'billing_failed', 502);
  }
}
