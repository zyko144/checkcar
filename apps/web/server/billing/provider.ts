/**
 * Fournisseurs de paiement remplaçables (ADR-0007 / ADR-0016). Les droits ne viennent JAMAIS d'une redirection :
 * seuls des événements vérifiés, normalisés ici puis appliqués par `apply_billing_event`, font foi.
 */
export type BillingOwner = { userId: string; organizationId: string | null };

export type NormalizedEvent =
  | {
      kind: 'subscription';
      subscription_id: string;
      customer_id?: string | null;
      status: 'trialing' | 'active' | 'past_due' | 'canceled' | 'incomplete' | 'unpaid';
      plan_id?: string | null;
      period_end?: string | null;
      cancel_at_period_end?: boolean;
      user_id?: string | null;
      organization_id?: string | null;
    }
  | {
      kind: 'invoice';
      invoice_id: string;
      subscription_id: string | null;
      amount_cents: number;
      currency: string;
      status: 'paid' | 'open' | 'failed' | 'void';
      hosted_url?: string | null;
      period_end?: string | null;
    };

export type VerifiedEvent = { id: string; type: string; data: NormalizedEvent | null };

export interface BillingProvider {
  readonly id: 'stripe' | 'mock';
  createCheckout(input: {
    owner: BillingOwner;
    planId: string;
    priceId: string | null;
    email: string;
    successUrl: string;
    cancelUrl: string;
  }): Promise<{ url: string }>;
  createPortal(input: { customerId: string; returnUrl: string }): Promise<{ url: string } | null>;
  /** Vérifie la signature et normalise ; lève une erreur si invalide. */
  verifyWebhook(rawBody: string, headers: Headers): Promise<VerifiedEvent>;
}
