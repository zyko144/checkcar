import type { Metadata } from 'next';
import { Upload, Warehouse } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { EmptyState, PageHeader, Table } from '@/components/ui/display';

export const metadata: Metadata = { title: 'CheckCar Pro' };

export default function ProHome() {
  return (
    <>
      <PageHeader
        title="Parc automobile"
        description="Organisation : —"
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
            description="La gestion du parc arrive en phase 9 (organisation et rôles en phase 3)."
          />
        }
      />
    </>
  );
}
