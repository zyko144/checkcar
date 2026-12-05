import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, Car, FileClock } from 'lucide-react';
import { listCases } from '@checkcar/api-client';
import { caseTitle, formatKm } from '@checkcar/domain';
import { LinkButton } from '@/components/ui/button';
import { Badge, EmptyState, PageHeader } from '@/components/ui/display';
import { getServerSupabase } from '@/lib/supabase/server';

export const metadata: Metadata = { title: 'HistoVec' };

const STEPS = [
  [
    'Demandez le lien',
    'Le vendeur génère son rapport gratuit sur HistoVec et vous envoie le lien.',
  ],
  [
    'Importez ou saisissez',
    'Captures du rapport lues pour vous, ou saisie : vous confirmez chaque valeur.',
  ],
  [
    'Comparez',
    'Kilométrage, immatriculation, contrôle technique, gage, vol, sinistres : ce qui colle et ce qui cloche.',
  ],
] as const;

export default async function HistovecHome() {
  const sb = await getServerSupabase();
  const cases = sb ? await listCases(sb, { status: 'open' }).catch(() => []) : [];
  const { data: rows } =
    sb && cases.length
      ? await sb
          .from('case_histovec')
          .select('case_id, updated_at')
          .in(
            'case_id',
            cases.map((c) => c.id),
          )
      : { data: [] };
  const done = new Map((rows ?? []).map((r) => [r.case_id as string, r.updated_at as string]));
  return (
    <>
      <PageHeader
        title={
          <span className="flex items-center gap-3">
            <FileClock className="size-7 text-primary-light" aria-hidden />
            <span className="text-shimmer">HistoVec</span>
          </span>
        }
        description="Le rapport officiel et gratuit d’historique du véhicule, comparé avec l’annonce."
      />
      <ol className="mb-10 grid gap-3 sm:grid-cols-3">
        {STEPS.map(([t, d], i) => (
          <li key={t} className="rounded-2xl border border-white/5 bg-surface/70 p-4">
            <span className="grid size-7 place-items-center rounded-full bg-action text-xs font-bold text-on-action">
              {i + 1}
            </span>
            <p className="mt-2 font-medium">{t}</p>
            <p className="mt-1 text-sm text-muted">{d}</p>
          </li>
        ))}
      </ol>
      <p className="-mt-6 mb-8 text-xs text-muted">
        Veyro ne consulte pas HistoVec lui-même : seul le vendeur peut partager son rapport.
      </p>

      <h2 className="mb-3 text-lg font-semibold">Vos dossiers</h2>
      {cases.length === 0 ? (
        <EmptyState
          icon={Car}
          title="Aucun dossier"
          description="Ajoutez d’abord une annonce, puis comparez son rapport HistoVec."
          action={<LinkButton href="/analyze">Analyser une voiture</LinkButton>}
        />
      ) : (
        <ul className="space-y-2">
          {cases.map((c) => {
            const at = done.get(c.id);
            return (
              <li key={c.id}>
                <Link
                  href={`/histovec/${c.id}`}
                  className="lift flex items-center gap-3 rounded-2xl border border-white/5 bg-surface/70 p-4 hover:border-primary/50"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{caseTitle(c)}</p>
                    <p className="text-sm text-muted">
                      {c.mileage_km != null ? formatKm(c.mileage_km) : 'Kilométrage inconnu'}
                      {at ? ` · relevé du ${new Date(at).toLocaleDateString('fr-FR')}` : ''}
                    </p>
                  </div>
                  <Badge tone={at ? 'success' : 'neutral'}>{at ? 'Comparé' : 'À faire'}</Badge>
                  <ArrowRight className="size-4 shrink-0 text-muted" aria-hidden />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
