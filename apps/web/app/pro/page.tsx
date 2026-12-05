import type { Metadata } from 'next';
import { Building2, Upload, Warehouse } from 'lucide-react';
import { ORG_ROLE_LABEL } from '@checkcar/domain';
import { CreateOrgForm } from '@/components/account/forms';
import { Button } from '@/components/ui/button';
import { Card, EmptyState, PageHeader, Table } from '@/components/ui/display';
import { getOrgContext, getSessionUser } from '@/lib/supabase/server';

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

  return (
    <>
      <PageHeader
        title="Parc automobile"
        description={`${active.name} · ${ORG_ROLE_LABEL[active.role]}`}
        actions={
          <>
            <Button disabled title="Disponible en phase 9">
              + Ajouter un véhicule
            </Button>
            <Button variant="secondary" disabled title="Disponible en phase 9">
              <Upload className="size-4" aria-hidden /> Importer un fichier
            </Button>
          </>
        }
      />
      <Table
        caption="Parc automobile"
        head={['Véhicule', 'Stock', 'Dossier', 'Dernière activité']}
        rows={[]}
        empty={
          <EmptyState
            icon={Warehouse}
            title="Aucun véhicule dans le parc"
            description="La gestion du parc arrive en phase 9."
          />
        }
      />
    </>
  );
}
