import type { Metadata } from 'next';
import { MfaFlow } from '@/components/account/mfa';
import { PageHeader } from '@/components/ui/display';

export const metadata: Metadata = { title: 'Double authentification' };

export default async function MfaPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const { next } = await searchParams;
  return (
    <>
      <PageHeader
        title="Double authentification"
        description="Protège votre compte avec un code temporaire. Obligatoire pour l’administration et le support."
      />
      <MfaFlow next={next} />
    </>
  );
}
