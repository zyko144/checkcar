import type { Metadata } from 'next';
import { Building2, Upload, Warehouse } from 'lucide-react';
import {
  canOrg,
  caseCompleteness,
  caseTitle,
  formatKm,
  formatPrice,
  ORG_ROLE_LABEL,
  TRACKING_STATUS_LABEL,
} from '@checkcar/domain';
import { listCases } from '@checkcar/api-client';
import Link from 'next/link';
import { CreateOrgForm } from '@/components/account/forms';
import { Button, LinkButton } from '@/components/ui/button';
import { Card, EmptyState, PageHeader, Table } from '@/components/ui/display';
import { getOrgContext, getServerSupabase, getSessionUser } from '@/lib/supabase/server';

export const metadata: Metadata = { title: 'CheckCar Pro' };

export default async function ProHome() {
  const user = await getSessionUser();
  const { active } = user ? await getOrgContext(user.id) : { active: null };

  if (!active)
    return (
      <>
        <PageHeader
          title="Bienvenue sur CheckCar Pro"
          description="Créez votre organisation pour gérer votre parc et votre équipe."
        />
        <Card className="max-w-2xl">
          <Building2 className="mb-3 size-6 text-primary" aria-hidden />
          <CreateOrgForm />
          <p className="mt-3 text-xs text-muted">
            Vous en serez propriétaire et pourrez inviter vos collaborateurs.
          </p>
        </Card>
      </>
    );

  const sb = await getServerSupabase();
  const cases = sb
    ? await listCases(sb, { scope: { kind: 'organization', id: active.id }, status: 'open' }).catch(
        () => [],
      )
    : [];
  return (
    <>
      <PageHeader
        title="Parc automobile"
        description={`${active.name} · ${ORG_ROLE_LABEL[active.role]}`}
        actions={
          <>
            {canOrg(active.role, 'case.create') && (
              <LinkButton href={`/analyze?org=${active.id}`}>+ Ajouter un véhicule</LinkButton>
            )}
            <Button variant="secondary" disabled title="Disponible en phase 9">
              <Upload className="size-4" aria-hidden /> Importer un fichier
            </Button>
          </>
        }
      />
      <Table
        caption="Parc automobile"
        head={['Véhicule', 'Prix', 'Suivi', 'Dossier', 'Dernière activité']}
        rows={cases.map((c) => [
          <Link
            key="t"
            href={`/vehicles/${c.id}`}
            className="font-medium text-primary-light hover:underline"
          >
            {caseTitle(c)}
          </Link>,
          `${formatPrice(c.price_eur)} · ${formatKm(c.mileage_km)}`,
          TRACKING_STATUS_LABEL[c.tracking_status],
          `${caseCompleteness(c, c.photoCount).percent} %`,
          new Date(c.updated_at).toLocaleDateString('fr-FR'),
        ])}
        empty={
          <EmptyState
            icon={Warehouse}
            title="Aucun véhicule dans le parc"
            description="Ajoutez un premier véhicule à l’organisation. Import CSV et statistiques : phase 9."
          />
        }
      />
    </>
  );
}
