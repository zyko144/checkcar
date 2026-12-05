import { createHmac, timingSafeEqual } from 'node:crypto';
/* eslint-disable @typescript-eslint/no-explicit-any -- objets Stripe non typés (pas de SDK) : seuls quelques champs sont lus et validés */
import type { BillingProvider, NormalizedEvent, VerifiedEvent } from './provider';

const API = 'https://api.stripe.com/v1';
const TOLERANCE_S = 300;

/** Encode un objet imbriqué au format application/x-www-form-urlencoded attendu par Stripe (a[b][0]=c). */
export function formEncode(obj: Record<string, unknown>, prefix = ''): string[] {
  return Object.entries(obj).flatMap(([k, v]) => {
    const key = prefix ? `${prefix}[${k}]` : k;
    if (v === undefined || v === null) return [];
    if (Array.isArray(v))
      return v.flatMap((x, i) =>
        typeof x === 'object'
          ? formEncode(x as Record<string, unknown>, `${key}[${i}]`)
          : [`${encodeURIComponent(`${key}[${i}]`)}=${encodeURIComponent(String(x))}`],
      );
    if (typeof v === 'object') return formEncode(v as Record<string, unknown>, key);
    return [`${encodeURIComponent(key)}=${encodeURIComponent(String(v))}`];
  });
}

/** Vérification de l'en-tête Stripe-Signature (t=…, v1=…) : HMAC-SHA256 de « t.corps », tolérance 5 min. */
export function verifyStripeSignature(
  rawBody: string,
  header: string | null,
  secret: string,
  nowS = Math.floor(Date.now() / 1000),
): boolean {
  if (!header) return false;
  const parts = Object.fromEntries(header.split(',').map((p) => p.split('=') as [string, string]));
  const t = Number(parts.t);
  const sigs = header
    .split(',')
    .filter((p) => p.startsWith('v1='))
    .map((p) => p.slice(3));
  if (!t || !sigs.length || Math.abs(nowS - t) > TOLERANCE_S) return false;
  const expected = createHmac('sha256', secret).update(`${t}.${rawBody}`).digest();
  return sigs.some((s) => {
    const got = Buffer.from(s, 'hex');
    return got.length === expected.length && timingSafeEqual(got, expected);
  });
}

const iso = (s?: number | null) => (s ? new Date(s * 1000).toISOString() : null);

/** Traduit un événement Stripe (format de l'API) en événement CheckCar ; null = sans effet sur les droits. */
export function normalizeStripeEvent(
  type: string,
  obj: Record<string, any>,
  planForPrice: (priceId: string) => string | null,
): NormalizedEvent | null {
  if (type.startsWith('customer.subscription.')) {
    const item = obj.items?.data?.[0];
    const priceId: string | undefined = item?.price?.id;
    const status = ['trialing', 'active', 'past_due', 'canceled', 'incomplete', 'unpaid'].includes(
      obj.status,
    )
      ? obj.status
      : obj.status === 'incomplete_expired'
        ? 'canceled'
        : 'incomplete';
    return {
      kind: 'subscription',
      subscription_id: obj.id,
      customer_id: typeof obj.customer === 'string' ? obj.customer : obj.customer?.id,
      status: type === 'customer.subscription.deleted' ? 'canceled' : status,
      plan_id: obj.metadata?.plan_id || (priceId ? planForPrice(priceId) : null),
      // selon la version d'API, la fin de période est sur l'abonnement ou sur l'élément
      period_end: iso(
        type === 'customer.subscription.deleted'
          ? (obj.ended_at ?? obj.current_period_end)
          : (obj.current_period_end ?? item?.current_period_end),
      ),
      cancel_at_period_end: !!obj.cancel_at_period_end,
      user_id: obj.metadata?.user_id || null,
      organization_id: obj.metadata?.organization_id || null,
    };
  }
  if (type === 'invoice.paid' || type === 'invoice.payment_failed' || type === 'invoice.voided') {
    const sub = obj.subscription ?? obj.parent?.subscription_details?.subscription ?? null;
    return {
      kind: 'invoice',
      invoice_id: obj.id,
      subscription_id: typeof sub === 'string' ? sub : (sub?.id ?? null),
      amount_cents: type === 'invoice.paid' ? (obj.amount_paid ?? 0) : (obj.amount_due ?? 0),
      currency: obj.currency ?? 'eur',
      status: type === 'invoice.paid' ? 'paid' : type === 'invoice.voided' ? 'void' : 'failed',
      hosted_url: obj.hosted_invoice_url ?? null,
      period_end: iso(obj.period_end),
    };
  }
  return null;
}

export function stripeProvider(
  secretKey: string,
  webhookSecret: string | undefined,
  planForPrice: (priceId: string) => string | null,
): BillingProvider {
  async function call(path: string, body: Record<string, unknown>) {
    const res = await fetch(`${API}${path}`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${secretKey}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: formEncode(body).join('&'),
    });
    const json = (await res.json()) as Record<string, any>;
    if (!res.ok) throw new Error(`stripe_${res.status}_${json.error?.code ?? 'error'}`);
    return json;
  }
  return {
    id: 'stripe',
    async createCheckout({ owner, planId, priceId, email, successUrl, cancelUrl }) {
      if (!priceId)
        throw Object.assign(new Error('plan_not_purchasable'), { code: 'plan_not_purchasable' });
      const metadata = {
        plan_id: planId,
        user_id: owner.organizationId ? '' : owner.userId,
        organization_id: owner.organizationId ?? '',
      };
      const s = await call('/checkout/sessions', {
        mode: 'subscription',
        line_items: [{ price: priceId, quantity: 1 }],
        customer_email: email,
        client_reference_id: owner.organizationId ?? owner.userId,
        success_url: successUrl,
        cancel_url: cancelUrl,
        allow_promotion_codes: true,
        subscription_data: { metadata },
        metadata,
      });
      return { url: s.url as string };
    },
    async createPortal({ customerId, returnUrl }) {
      const s = await call('/billing_portal/sessions', {
        customer: customerId,
        return_url: returnUrl,
      });
      return { url: s.url as string };
    },
    async verifyWebhook(rawBody, headers): Promise<VerifiedEvent> {
      if (!webhookSecret)
        throw Object.assign(new Error('webhook_not_configured'), {
          code: 'webhook_not_configured',
        });
      if (!verifyStripeSignature(rawBody, headers.get('stripe-signature'), webhookSecret))
        throw Object.assign(new Error('invalid_signature'), { code: 'invalid_signature' });
      const evt = JSON.parse(rawBody) as {
        id: string;
        type: string;
        data: { object: Record<string, any> };
      };
      return {
        id: evt.id,
        type: evt.type,
        data: normalizeStripeEvent(evt.type, evt.data.object, planForPrice),
      };
    },
  };
}
