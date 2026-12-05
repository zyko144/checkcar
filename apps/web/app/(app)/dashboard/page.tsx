import type { Metadata } from 'next';
import {
  ClipboardCheck,
  FileQuestion,
  Heart,
  MessageCircleQuestion,
  ScanSearch,
} from 'lucide-react';
import { LinkButton } from '@/components/ui/button';
import { Card, EmptyState, PageHeader, Table } from '@/components/ui/display';
import { getSessionUser } from '@/lib/supabase/server';

export const metadata: Metadata = { title: 'Vue d’ensemble' };

const stats = [
  { label: 'Analyses', icon: ScanSearch },
  { label: 'Favoris', icon: Heart },
  { label: 'Visites à venir', icon: ClipboardCheck },
];

export default async function DashboardPage() {
  const user = await getSessionUser();
  return (
    <>
      <PageHeader
        title={`Bonjour${user?.displayName ? `, ${user.displayName}` : ''}`}
        description="Votre prochain achat commence ici."
        actions={
          <>
            <LinkButton href="/analyze">+ Analyser une voiture</LinkButton>
            <LinkButton href="/compare" variant="secondary">
              Comparer des véhicules
            </LinkButton>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-3">
        {stats.map((s) => (
          <Card key={s.label} className="flex items-center gap-4">
            <div className="rounded-lg bg-primary/15 p-3 text-primary">
              <s.icon className="size-5" aria-hidden />
            </div>
            <div>
              <p className="text-sm text-muted">{s.label}</p>
              {/* Aucune donnée tant que les dossiers ne sont pas branchés (phase 4) : pas de faux chiffres. */}
              <p className="text-2xl font-semibold tabular-nums" aria-label="Aucune donnée">
                —
              </p>
            </div>
          </Card>
        ))}
      </div>

      <h2 className="mb-3 mt-10 text-lg font-semibold">Vos dernières analyses</h2>
      <Table
        caption="Dernières analyses"
        head={['Véhicule', 'Prix', 'Date', 'Complétude', '']}
        rows={[]}
        empty={
          <EmptyState
            icon={ScanSearch}
            title="Aucune analyse pour l’instant"
            description="Collez le lien d’une annonce ou saisissez les informations d’un véhicule."
            action={<LinkButton href="/analyze">Analyser une voiture</LinkButton>}
          />
        }
      />

      <h2 className="mb-3 mt-10 text-lg font-semibold">Conseils pour votre prochain achat</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <FileQuestion className="mb-2 size-5 text-primary" aria-hidden />
          <p className="font-medium">Documents à demander</p>
          <p className="mt-1 text-sm text-muted">
            Contrôle technique, factures d’entretien, et rapport HistoVec que le vendeur peut vous
            partager.
          </p>
        </Card>
        <Card>
          <MessageCircleQuestion className="mb-2 size-5 text-primary" aria-hidden />
          <p className="font-medium">Questions à poser</p>
          <p className="mt-1 text-sm text-muted">
            Historique d’entretien, nombre de propriétaires, raison de la vente, dernières
            interventions.
          </p>
        </Card>
      </div>
    </>
  );
}
