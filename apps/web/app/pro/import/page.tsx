import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { canOrg } from '@checkcar/domain';
import { CSV_COLUMNS } from '@checkcar/schemas';
import { CsvImport } from '@/components/pro/csv-import';
import { Card, PageHeader, Table } from '@/components/ui/display';
import { proContext } from '@/lib/pro';

export const metadata: Metadata = { title: 'Import CSV' };

export default async function ImportPage() {
  const ctx = await proContext();
  if (!ctx?.active) redirect('/pro');
  if (!canOrg(ctx.active.role, 'case.create'))
    return (
      <>
        <PageHeader title="Import CSV" />
        <Card>Votre rôle ({ctx.active.role}) ne permet pas d’ajouter des véhicules.</Card>
      </>
    );
  return (
    <>
      <PageHeader
        title="Importer un parc (CSV)"
        description={`Les véhicules seront ajoutés à ${ctx.active.name}.`}
      />
      <div className="space-y-6">
        <CsvImport orgId={ctx.active.id} />
        <Table
          caption="Colonnes du modèle"
          head={['Colonne', 'Contenu', 'Exemple']}
          rows={CSV_COLUMNS.map((c) => [<code key="h">{c.header}</code>, c.help, c.example || '—'])}
        />
      </div>
    </>
  );
}
