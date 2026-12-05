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
import {
  caseCompleteness,
  caseTitle,
  COMPLETENESS_LABEL,
  formatKm,
  formatPrice,
} from '@checkcar/domain';
import { listCases } from '@checkcar/api-client';
import Link from 'next/link';
import { getServerSupabase, getSessionUser } from '@/lib/supabase/server';

export const metadata: Metadata = { title: 'Vue d’ensemble' };

export default async function DashboardPage() {
  const [user, sb] = await Promise.all([getSessionUser(), getServerSupabase()]);
  const cases = sb ? await listCases(sb, { status: 'open' }).catch(() => []) : [];
  // Les visites arrivent en phase 7 : pas de faux chiffre en attendant
  const stats = [
    { label: 'Dossiers en cours', icon: ScanSearch, value: cases.length as number | null },
    { label: 'Favoris', icon: Heart, value: cases.filter((c) => c.saved).length as number | null },
    { label: 'Visites à venir', icon: ClipboardCheck, value: null },
  ];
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
              <p className="text-2xl font-semibold tabular-nums">
                {s.value ?? <span aria-label="Disponible en phase 7">—</span>}
              </p>
            </div>
          </Card>
        ))}
      </div>

      <h2 className="mb-3 mt-10 text-lg font-semibold">Vos derniers dossiers</h2>
      <Table
        caption="Derniers dossiers"
        head={['Véhicule', 'Prix', 'Kilométrage', 'Complétude', 'Mis à jour']}
        rows={cases.slice(0, 5).map((c) => [
          <Link
            key="t"
            href={`/vehicles/${c.id}`}
            className="font-medium text-primary-light hover:underline"
          >
            {caseTitle(c)}
          </Link>,
          formatPrice(c.price_eur),
          formatKm(c.mileage_km),
          `${COMPLETENESS_LABEL[caseCompleteness(c, c.photoCount).level]} (${caseCompleteness(c, c.photoCount).percent} %)`,
          new Date(c.updated_at).toLocaleDateString('fr-FR'),
        ])}
        empty={
          <EmptyState
            icon={ScanSearch}
            title="Aucun dossier pour l’instant"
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
