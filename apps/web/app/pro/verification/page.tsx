import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getOrgProfile, listOrgDocuments, orgPhotoUrl } from '@checkcar/api-client';
import { canOrg } from '@checkcar/domain';
import { VerificationForm } from '@/components/pro/verification-form';
import { Card, PageHeader } from '@/components/ui/display';
import { proContext } from '@/lib/pro';

export const metadata: Metadata = { title: 'Vérification de l’entreprise' };

export default async function VerificationPage() {
  const ctx = await proContext();
  if (!ctx?.active) redirect('/pro');
  const { sb, active } = ctx;
  const manage = canOrg(active.role, 'members.manage');
  const [org, docs] = await Promise.all([
    getOrgProfile(sb, active.id).catch(() => null),
    manage ? listOrgDocuments(sb, active.id).catch(() => []) : Promise.resolve([]),
  ]);
  if (!org) return <Card>Organisation introuvable.</Card>;
  return (
    <>
      <PageHeader
        title="Vérification de l’entreprise"
        description="Les comptes professionnels sont vérifiés par CheckCar pour protéger les acheteurs."
      />
      <VerificationForm
        org={org}
        docs={docs}
        photoUrl={org.photo_path ? orgPhotoUrl(sb, org.photo_path) : null}
        canManage={manage}
      />
    </>
  );
}
