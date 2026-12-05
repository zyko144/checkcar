import type { SupabaseClient } from '@supabase/supabase-js';
import type { BillingProvider } from './provider';
import { stripeProvider } from './stripe';

export type PlanRow = {
  id: string;
  name: string;
  audience: 'individual' | 'organization';
  price_cents_month: number | null;
  stripe_price_id: string | null;
};

/**
 * Fournisseur actif : Stripe si STRIPE_SECRET_KEY est défini ; sinon « mock » UNIQUEMENT hors production
 * et sur demande explicite (BILLING_PROVIDER=mock) ; sinon aucun (paiement indisponible, jamais simulé en prod).
 */
export function billingMode(env: NodeJS.ProcessEnv = process.env): 'stripe' | 'mock' | null {
  if (env.STRIPE_SECRET_KEY) return 'stripe';
  if (env.BILLING_PROVIDER === 'mock' && env.VERCEL_ENV !== 'production') return 'mock';
  return null;
}

export async function getBillingProvider(
  admin: SupabaseClient,
  env: NodeJS.ProcessEnv = process.env,
): Promise<BillingProvider | null> {
  if (billingMode(env) !== 'stripe') return null;
  const { data } = await admin.from('plans').select('id, stripe_price_id');
  const byPrice = new Map(
    (data ?? [])
      .filter((p) => p.stripe_price_id)
      .map((p) => [p.stripe_price_id as string, p.id as string]),
  );
  return stripeProvider(
    env.STRIPE_SECRET_KEY!,
    env.STRIPE_WEBHOOK_SECRET,
    (price) => byPrice.get(price) ?? null,
  );
}
