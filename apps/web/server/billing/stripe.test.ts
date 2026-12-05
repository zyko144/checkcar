import { createHmac } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { formEncode, normalizeStripeEvent, verifyStripeSignature } from './stripe';
import { billingMode } from './index';

const sign = (body: string, t: number, secret = 'whsec_test') =>
  `t=${t},v1=${createHmac('sha256', secret).update(`${t}.${body}`).digest('hex')}`;

describe('webhook Stripe', () => {
  const body = '{"id":"evt_1"}';
  const now = 1_800_000_000;
  it('signature valide acceptée', () =>
    expect(verifyStripeSignature(body, sign(body, now), 'whsec_test', now)).toBe(true));
  it('webhook invalide refusé : mauvaise clé, corps modifié, en-tête absent, trop ancien', () => {
    expect(verifyStripeSignature(body, sign(body, now, 'autre'), 'whsec_test', now)).toBe(false);
    expect(verifyStripeSignature('{"id":"evt_2"}', sign(body, now), 'whsec_test', now)).toBe(false);
    expect(verifyStripeSignature(body, null, 'whsec_test', now)).toBe(false);
    expect(verifyStripeSignature(body, sign(body, now - 600), 'whsec_test', now)).toBe(false);
  });
});

describe('normalisation', () => {
  const plan = (p: string) => (p === 'price_pro' ? 'pro' : null);
  it('abonnement : plan par métadonnée ou par prix, fin de période sur l’élément (API récente)', () => {
    const e = normalizeStripeEvent(
      'customer.subscription.updated',
      {
        id: 'sub_1',
        customer: 'cus_1',
        status: 'active',
        metadata: { organization_id: 'o1' },
        items: { data: [{ price: { id: 'price_pro' }, current_period_end: 1_900_000_000 }] },
      },
      plan,
    );
    expect(e).toMatchObject({
      kind: 'subscription',
      plan_id: 'pro',
      organization_id: 'o1',
      status: 'active',
    });
    expect(e && 'period_end' in e && e.period_end).toBe(
      new Date(1_900_000_000 * 1000).toISOString(),
    );
  });
  it('suppression = annulé ; paiement échoué = facture « failed »', () => {
    expect(
      normalizeStripeEvent(
        'customer.subscription.deleted',
        { id: 's', status: 'active', ended_at: 1, items: { data: [] } },
        plan,
      ),
    ).toMatchObject({ status: 'canceled' });
    expect(
      normalizeStripeEvent(
        'invoice.payment_failed',
        {
          id: 'in_1',
          parent: { subscription_details: { subscription: 'sub_1' } },
          amount_due: 499,
        },
        plan,
      ),
    ).toMatchObject({ status: 'failed', subscription_id: 'sub_1', amount_cents: 499 });
    expect(normalizeStripeEvent('checkout.session.completed', {}, plan)).toBeNull();
  });
  it('encodage formulaire imbriqué', () => {
    expect(
      formEncode({
        line_items: [{ price: 'p', quantity: 1 }],
        subscription_data: { metadata: { a: 'b' } },
      }).join('&'),
    ).toBe(
      'line_items%5B0%5D%5Bprice%5D=p&line_items%5B0%5D%5Bquantity%5D=1&subscription_data%5Bmetadata%5D%5Ba%5D=b',
    );
  });
});

describe('mode de facturation', () => {
  const env = (e: Record<string, string>) => e as unknown as NodeJS.ProcessEnv;
  it('jamais de simulation en production', () => {
    expect(billingMode(env({ BILLING_PROVIDER: 'mock', VERCEL_ENV: 'production' }))).toBeNull();
    expect(billingMode(env({ BILLING_PROVIDER: 'mock', VERCEL_ENV: 'preview' }))).toBe('mock');
    expect(billingMode(env({ STRIPE_SECRET_KEY: 'sk' }))).toBe('stripe');
    expect(billingMode(env({}))).toBeNull();
  });
});
