import Link from 'next/link';
import { Check } from 'lucide-react';
import type { Plan } from '@checkcar/api-client';
import { formatPlanPrice } from '@checkcar/domain';
import { cn } from '@/lib/cn';
import { buttonClass } from '../ui/button';
import { PlanButton } from './plan-button';
import { paymentsEnabled } from '@/lib/beta';
import { WaitlistButton } from './waitlist-button';

/** Cartes d'offres, alimentées par la table `plans` (aucun prix en dur). */
export function PlanCards({
  plans,
  current,
  loggedIn,
  orgId,
  highlight,
}: {
  plans: Plan[];
  current?: string;
  loggedIn: boolean;
  orgId?: string | null;
  highlight?: string;
}) {
  return (
    <div className={cn('grid gap-5', plans.length >= 3 ? 'md:grid-cols-3' : 'md:grid-cols-2')}>
      {plans.map((p) => {
        const isCurrent = p.id === current;
        const hot = p.id === highlight;
        return (
          <article
            key={p.id}
            className={cn(
              'lift relative flex flex-col gap-5 rounded-2xl border bg-surface/70 p-6',
              hot
                ? 'border-primary/60 shadow-[0_20px_60px_-25px_rgba(31,111,235,0.7)]'
                : 'border-white/5',
            )}
          >
            {hot && (
              <span className="absolute -top-3 left-6 rounded-full bg-action px-3 py-1 text-xs font-semibold text-on-action">
                Recommandé
              </span>
            )}
            <div>
              <h3 className="text-lg font-semibold">{p.name}</h3>
              <p className="mt-2">
                <span className="text-4xl font-bold tabular-nums">
                  {formatPlanPrice(p.price_cents_month)}
                </span>
                {!!p.price_cents_month && <span className="text-muted"> / mois</span>}
              </p>
            </div>
            <ul className="flex-1 space-y-2.5 text-sm">
              {p.features.map((f) => (
                <li key={f} className="flex gap-2.5">
                  <Check className="mt-0.5 size-4 shrink-0 text-primary-light" aria-hidden /> {f}
                </li>
              ))}
            </ul>
            {isCurrent ? (
              <span className={buttonClass('secondary', 'md', 'pointer-events-none w-full')}>
                Votre offre actuelle
              </span>
            ) : p.price_cents_month === 0 ? (
              <Link
                href={loggedIn ? '/dashboard' : '/signup'}
                className={buttonClass('secondary', 'md', 'w-full')}
              >
                {loggedIn ? 'Inclus' : 'Commencer gratuitement'}
              </Link>
            ) : !paymentsEnabled() ? (
              <div className="space-y-2">
                {loggedIn ? (
                  <WaitlistButton planId={p.id} planName={p.name} />
                ) : (
                  <Link
                    href={`/signup?next=${encodeURIComponent('/pricing')}`}
                    className={buttonClass('dark', 'md', 'w-full')}
                  >
                    Me prévenir à l’ouverture
                  </Link>
                )}
                <p className="text-center text-xs text-muted">
                  Bientôt — tout est gratuit pendant la bêta
                </p>
              </div>
            ) : loggedIn ? (
              <PlanButton
                planId={p.id}
                orgId={orgId}
                label={`Choisir ${p.name}`}
                variant={hot ? 'primary' : 'dark'}
              />
            ) : (
              <Link
                href={`/signup?next=${encodeURIComponent('/pricing')}`}
                className={buttonClass(hot ? 'primary' : 'dark', 'md', 'w-full')}
              >
                Choisir {p.name}
              </Link>
            )}
          </article>
        );
      })}
    </div>
  );
}
