import Link from 'next/link';
import type { Entitlements, Invoice, Subscription } from '@checkcar/api-client';
import { formatPlanPrice, SUBSCRIPTION_STATUS_LABEL } from '@checkcar/domain';
import { Badge } from '../ui/display';
import { PortalButton } from './plan-button';

const USAGE: { key: keyof Entitlements['usage']; label: string }[] = [
  { key: 'vehicles', label: 'Véhicules suivis' },
  { key: 'analyses_per_month', label: 'Analyses ce mois-ci' },
  { key: 'members', label: 'Membres' },
];

export function BillingOverview({
  ent,
  sub,
  invoices,
  orgId,
  pricingHref,
}: {
  ent: Entitlements;
  sub: Subscription | null;
  invoices: Invoice[];
  orgId?: string | null;
  pricingHref: string;
}) {
  return (
    <div className="space-y-6">
      <section className="relative overflow-hidden rounded-2xl border border-primary/20 bg-gradient-to-br from-primary/15 via-surface/80 to-surface/60 p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2">
            <p className="text-xs uppercase tracking-wide text-primary-light">Votre offre</p>
            <p className="text-3xl font-bold">{ent.plan_name}</p>
            {sub && (
              <p className="flex flex-wrap items-center gap-2 text-sm text-muted">
                <Badge
                  tone={
                    sub.status === 'active' || sub.status === 'trialing' ? 'success' : 'warning'
                  }
                >
                  {SUBSCRIPTION_STATUS_LABEL[sub.status] ?? sub.status}
                </Badge>
                {sub.current_period_end &&
                  `${sub.cancel_at_period_end || sub.status === 'canceled' ? 'Fin d’accès le' : 'Renouvellement le'} ${new Date(sub.current_period_end).toLocaleDateString('fr-FR')}`}
                {sub.provider === 'mock' && (
                  <Badge tone="warning">Mode test, aucun paiement réel</Badge>
                )}
              </p>
            )}
            {sub?.status === 'past_due' && (
              <p className="text-sm text-warning">
                Le dernier paiement a échoué : mettez à jour votre moyen de paiement pour garder
                l’accès après la période en cours.
              </p>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            {sub?.provider === 'stripe' && <PortalButton orgId={orgId} />}
            <Link
              href={pricingHref}
              className="inline-flex h-11 items-center rounded-md bg-action px-5 text-sm font-medium text-on-action hover:bg-action-hover"
            >
              Changer d’offre
            </Link>
          </div>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-3">
        {USAGE.filter((u) => orgId || u.key !== 'members').map((u) => {
          const lim = ent.limits[u.key];
          const used = ent.usage[u.key];
          const pct = lim ? Math.min(100, Math.round((used / lim) * 100)) : 0;
          return (
            <div
              key={u.key}
              className="space-y-2 rounded-2xl border border-white/5 bg-surface/70 p-5"
            >
              <p className="text-sm text-muted">{u.label}</p>
              <p className="text-2xl font-bold tabular-nums">
                {used}
                <span className="text-base font-normal text-muted">
                  {' '}
                  / {lim == null ? '∞' : lim}
                </span>
              </p>
              {lim != null && (
                <div className="h-1.5 overflow-hidden rounded-full bg-bg-elevated">
                  <div
                    className={`h-full ${pct >= 100 ? 'bg-danger' : pct >= 80 ? 'bg-warning' : 'bg-action'}`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              )}
            </div>
          );
        })}
      </section>

      <section className="space-y-3 rounded-2xl border border-white/5 bg-surface/70 p-5">
        <h3 className="text-lg font-semibold">Factures</h3>
        {invoices.length === 0 ? (
          <p className="text-sm text-muted">Aucune facture pour l’instant.</p>
        ) : (
          <ul className="divide-y divide-white/5 text-sm">
            {invoices.map((i) => (
              <li key={i.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <span>{new Date(i.created_at).toLocaleDateString('fr-FR')}</span>
                <span className="tabular-nums">{formatPlanPrice(i.amount_cents)}</span>
                <Badge
                  tone={
                    i.status === 'paid' ? 'success' : i.status === 'failed' ? 'danger' : 'neutral'
                  }
                >
                  {i.status === 'paid'
                    ? 'Payée'
                    : i.status === 'failed'
                      ? 'Échec'
                      : i.status === 'void'
                        ? 'Annulée'
                        : 'En attente'}
                </Badge>
                {i.hosted_url && (
                  <a
                    href={i.hosted_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-primary-light hover:underline"
                  >
                    Voir
                  </a>
                )}
              </li>
            ))}
          </ul>
        )}
        <p className="text-xs text-muted">
          Paiements traités par Stripe. CheckCar ne stocke aucune donnée de carte bancaire.
        </p>
      </section>
    </div>
  );
}
