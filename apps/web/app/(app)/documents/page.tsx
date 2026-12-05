import type { Metadata } from 'next';
import Link from 'next/link';
import { FileText } from 'lucide-react';
import { listAllDocuments } from '@checkcar/api-client';
import {
  caseTitle,
  DOCUMENT_STATUS_LABEL,
  DOCUMENT_TYPE_LABEL,
  KEY_DOCUMENTS,
} from '@checkcar/domain';
import { LinkButton } from '@/components/ui/button';
import { Badge, Card, EmptyState, PageHeader, Table } from '@/components/ui/display';
import { getServerSupabase } from '@/lib/supabase/server';

export const metadata: Metadata = { title: 'Documents' };

export default async function DocumentsPage() {
  const sb = await getServerSupabase();
  const docs = sb ? await listAllDocuments(sb).catch(() => null) : [];
  return (
    <>
      <PageHeader
        title="Documents"
        description="Tous les documents ajoutés à vos dossiers. Ils sont privés et ne sont jamais présentés comme vérifiés par CheckCar."
      />
      <div className="space-y-8">
        <Card className="space-y-2">
          <h2 className="font-semibold">Les documents à demander au vendeur</h2>
          <ul className="grid gap-1 text-sm text-muted sm:grid-cols-2">
            {KEY_DOCUMENTS.map((d) => (
              <li key={d}>• {DOCUMENT_TYPE_LABEL[d]}</li>
            ))}
          </ul>
          <p className="text-xs text-muted">
            Ajoutez-les depuis la fiche du véhicule (section « Documents et photos »), en PDF ou en
            photo.
          </p>
        </Card>
        {docs === null ? (
          <EmptyState
            icon={FileText}
            title="Chargement impossible"
            description="Vérifiez votre connexion puis rechargez la page."
          />
        ) : (
          <Table
            caption="Documents"
            head={['Document', 'Véhicule', 'Catégorie', 'Date', 'État']}
            rows={docs.map((d) => [
              <span key="n" className="font-medium">
                {d.file_name}
              </span>,
              <Link
                key="v"
                href={`/vehicles/${d.case_id}#documents`}
                className="text-primary-light hover:underline"
              >
                {caseTitle(d.vehicle_cases)}
              </Link>,
              DOCUMENT_TYPE_LABEL[d.document_type],
              d.document_date ? new Date(d.document_date).toLocaleDateString('fr-FR') : '—',
              <Badge key="s" tone={d.status === 'failed' ? 'danger' : 'neutral'}>
                {DOCUMENT_STATUS_LABEL[d.status]}
              </Badge>,
            ])}
            empty={
              <EmptyState
                icon={FileText}
                title="Aucun document"
                description="Contrôle technique, factures, carnet, HistoVec partagé par le vendeur : ajoutez-les depuis la fiche d’un véhicule."
                action={<LinkButton href="/vehicles">Choisir un véhicule</LinkButton>}
              />
            }
          />
        )}
      </div>
    </>
  );
}
