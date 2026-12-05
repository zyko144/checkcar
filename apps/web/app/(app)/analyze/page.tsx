import type { Metadata } from 'next';
import { Suspense } from 'react';
import { canOrg } from '@checkcar/domain';
import { listListingAdapters } from '@checkcar/api-client';
import { AnalyzeWizard } from '@/components/cases/analyze-wizard';
import { PageHeader } from '@/components/ui/display';
import { getOrgContext, getServerSupabase, getSessionUser } from '@/lib/supabase/server';

export const metadata: Metadata = { title: 'Analyser un véhicule' };

export default async function AnalyzePage({
  searchParams,
}: {
  searchParams: Promise<{ org?: string }>;
}) {
  const { org } = await searchParams;
  const [user, sb] = await Promise.all([getSessionUser(), getServerSupabase()]);
  const [adapters, ctx] = await Promise.all([
    sb ? listListingAdapters(sb).catch(() => []) : [],
    user ? getOrgContext(user.id) : { orgs: [] },
  ]);
  const orgs = ctx.orgs
    .filter((o) => canOrg(o.role, 'case.create'))
    .map(({ id, name }) => ({ id, name }));

  return (
    <>
      <PageHeader
        title="Ajouter une annonce"
        description="Collez le lien ou le texte, ajoutez des captures : CheckCar remplit le dossier, vous vérifiez."
      />
      <Suspense>
        <AnalyzeWizard
          adapters={adapters}
          orgs={orgs}
          defaultOrg={orgs.some((o) => o.id === org) ? org : undefined}
        />
      </Suspense>
    </>
  );
}
