import type { Metadata } from 'next';
import Link from 'next/link';
import { listPlans } from '@checkcar/api-client';
import { Logo } from '@/components/logo';
import { PlanCards } from '@/components/billing/plan-cards';
import { getServerSupabase, getSessionUser } from '@/lib/supabase/server';

export const metadata: Metadata = { title: 'Tarifs' };

export default async function PricingPage({
  searchParams,
}: {
  searchParams: Promise<{ pour?: string }>;
}) {
  const pro = (await searchParams).pour === 'pro';
  const [sb, user] = await Promise.all([getServerSupabase(), getSessionUser()]);
  const plans = sb ? await listPlans(sb).catch(() => []) : [];
  const shown = plans.filter((p) => p.audience === (pro ? 'organization' : 'individual'));
  return (
    <main className="mx-auto max-w-5xl space-y-10 px-4 py-10">
      <div className="ambient" aria-hidden />
      <header className="flex items-center justify-between">
        <Link href="/">
          <Logo />
        </Link>
        <Link href={user ? '/dashboard' : '/login'} className="text-sm text-muted hover:text-text">
          {user ? 'Mon espace' : 'Se connecter'}
        </Link>
      </header>
      <div className="space-y-4 text-center">
        <h1 className="text-3xl font-bold tracking-tight sm:text-5xl">Des offres simples</h1>
        <p className="text-muted">Sans engagement, résiliable à tout moment.</p>
        <nav
          className="inline-flex rounded-full border border-white/10 bg-surface/70 p-1"
          aria-label="Type d’offre"
        >
          {[
            ['', 'Particuliers'],
            ['pro', 'Professionnels'],
          ].map(([v, l]) => (
            <Link
              key={v}
              href={v ? '/pricing?pour=pro' : '/pricing'}
              className={`rounded-full px-5 py-2 text-sm font-medium ${(v === 'pro') === pro ? 'bg-black text-white ring-1 ring-primary/50' : 'text-muted hover:text-text'}`}
            >
              {l}
            </Link>
          ))}
        </nav>
      </div>
      {shown.length === 0 ? (
        <p className="text-center text-muted">Offres indisponibles pour le moment.</p>
      ) : (
        <PlanCards
          plans={shown}
          loggedIn={!!user}
          highlight={pro ? 'pro' : 'premium'}
          orgId={null}
        />
      )}
      {pro && user && (
        <p className="text-center text-sm text-muted">
          Pour souscrire pour votre organisation, passez par Pro → Abonnement.
        </p>
      )}
      <p className="text-center text-xs text-muted">
        Paiement sécurisé par Stripe. CheckCar ne certifie pas l’état des véhicules, quelle que soit
        l’offre.
      </p>
    </main>
  );
}
