import type { Metadata } from 'next';
import { currentSubscription, listInvoices, listPlans, myEntitlements } from '@checkcar/api-client';
import { BillingOverview } from '@/components/billing/billing-overview';
import { PlanCards } from '@/components/billing/plan-cards';
import { Card, PageHeader } from '@/components/ui/display';
import { getServerSupabase, getSessionUser } from '@/lib/supabase/server';

export const metadata: Metadata = { title: 'Abonnement' };

export default async function BillingPage() {
  const [sb, user] = await Promise.all([getServerSupabase(), getSessionUser()]);
  if (!sb || !user) return null;
  const [ent, sub, invoices, plans] = await Promise.all([
    myEntitlements(sb).catch(() => null),
    currentSubscription(sb, user.id).catch(() => null),
    listInvoices(sb, user.id).catch(() => []),
    listPlans(sb).catch(() => []),
  ]);
  return (
    <>
      <PageHeader
        title="Abonnement"
        description="Votre offre, votre consommation et vos factures."
      />
      {!ent ? (
        <Card>Abonnement indisponible pour le moment. Rechargez la page.</Card>
      ) : (
        <div className="space-y-10">
          <BillingOverview ent={ent} sub={sub} invoices={invoices} pricingHref="#offres" />
          <section id="offres" className="scroll-mt-24 space-y-4">
            <h2 className="text-xl font-semibold">Offres</h2>
            <PlanCards
              plans={plans.filter((p) => p.audience === 'individual')}
              current={ent.plan_id}
              loggedIn
              highlight="premium"
            />
          </section>
        </div>
      )}
    </>
  );
}
