import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { currentSubscription, listInvoices, listPlans, myEntitlements } from '@checkcar/api-client';
import { canOrg } from '@checkcar/domain';
import { BillingOverview } from '@/components/billing/billing-overview';
import { PlanCards } from '@/components/billing/plan-cards';
import { Card, PageHeader } from '@/components/ui/display';
import { proContext } from '@/lib/pro';

export const metadata: Metadata = { title: 'Abonnement de l’organisation' };

export default async function ProBilling() {
  const ctx = await proContext();
  if (!ctx?.active) redirect('/pro');
  const { sb, active, user } = ctx;
  if (!canOrg(active.role, 'billing.manage'))
    return (
      <>
        <PageHeader title="Abonnement" />
        <Card>Seuls les propriétaires et administrateurs gèrent l’abonnement.</Card>
      </>
    );
  const [ent, sub, invoices, plans] = await Promise.all([
    myEntitlements(sb, active.id).catch(() => null),
    currentSubscription(sb, user.id, active.id).catch(() => null),
    listInvoices(sb, user.id, active.id).catch(() => []),
    listPlans(sb).catch(() => []),
  ]);
  return (
    <>
      <PageHeader title="Abonnement" description={active.name} />
      {!ent ? (
        <Card>Abonnement indisponible pour le moment.</Card>
      ) : (
        <div className="space-y-10">
          <BillingOverview
            ent={ent}
            sub={sub}
            invoices={invoices}
            orgId={active.id}
            pricingHref="#offres"
          />
          <section id="offres" className="scroll-mt-24 space-y-4">
            <h2 className="text-xl font-semibold">Offres professionnelles</h2>
            <PlanCards
              plans={plans.filter((p) => p.audience === 'organization')}
              current={ent.plan_id}
              loggedIn
              orgId={active.id}
              highlight="pro"
            />
          </section>
        </div>
      )}
    </>
  );
}
