import type { Metadata } from 'next';
import { Dropdown } from '@/components/ui/dropdown';
import Link from 'next/link';
import { Car, Search } from 'lucide-react';
import { caseCovers, listCases, type CaseScope, type ListCasesOptions } from '@checkcar/api-client';
import { TRACKING_STATUS, TRACKING_STATUS_LABEL, type TrackingStatus } from '@checkcar/domain';
import { CaseGrid } from '@/components/cases/case-grid';
import { LinkButton } from '@/components/ui/button';
import { EmptyState, PageHeader } from '@/components/ui/display';
import { getServerSupabase } from '@/lib/supabase/server';
import { cn } from '@/lib/cn';

export const metadata: Metadata = { title: 'Mes véhicules' };

type SP = {
  q?: string;
  fav?: string;
  scope?: string;
  archived?: string;
  track?: string;
  sort?: string;
};
const SORTS: { value: NonNullable<ListCasesOptions['sort']>; label: string }[] = [
  { value: 'updated', label: 'Récemment modifiés' },
  { value: 'price_asc', label: 'Prix croissant' },
  { value: 'price_desc', label: 'Prix décroissant' },
  { value: 'mileage_asc', label: 'Kilométrage croissant' },
  { value: 'year_desc', label: 'Plus récents' },
];

export default async function VehiclesPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const sb = await getServerSupabase();
  const scope: CaseScope = sp.scope === 'personal' ? { kind: 'personal' } : { kind: 'all' };
  let error = false;
  const cases = sb
    ? await listCases(sb, {
        scope,
        search: sp.q,
        favoritesOnly: sp.fav === '1',
        status: sp.archived === '1' ? 'archived' : 'open',
        tracking: (TRACKING_STATUS as readonly string[]).includes(sp.track ?? '')
          ? (sp.track as TrackingStatus)
          : undefined,
        sort: SORTS.some((x) => x.value === sp.sort)
          ? (sp.sort as ListCasesOptions['sort'])
          : undefined,
      }).catch(() => ((error = true), []))
    : [];
  const covers =
    sb && cases.length
      ? await caseCovers(
          sb,
          cases.map((c) => c.id),
        )
      : {};
  const filtered = !!(sp.q || sp.fav || sp.archived || sp.track);
  const link = (patch: Partial<SP>) => {
    const p = new URLSearchParams(
      Object.entries({ ...sp, ...patch }).filter(([, v]) => v) as [string, string][],
    );
    return `/vehicles${p.size ? `?${p}` : ''}`;
  };
  const chip = (active: boolean) =>
    cn(
      'rounded-full border px-3 py-1.5 text-sm',
      active
        ? 'border-primary bg-primary/15 text-text'
        : 'border-border text-muted hover:text-text',
    );

  return (
    <>
      <PageHeader
        title="Mes véhicules"
        description="Vos dossiers, leur complétude et leur statut de suivi."
        actions={
          <>
            <LinkButton href="/compare" variant="dark">
              Comparer
            </LinkButton>
            <LinkButton href="/analyze">+ Analyser une voiture</LinkButton>
          </>
        }
      />

      <form className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center" action="/vehicles">
        <label className="relative flex-1">
          <span className="sr-only">Rechercher un véhicule</span>
          <Search
            className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted"
            aria-hidden
          />
          <input
            name="q"
            defaultValue={sp.q}
            placeholder="Marque, modèle, version…"
            className="h-10 w-full rounded-full border border-border bg-surface pl-9 pr-4 text-sm focus:border-primary focus:outline-none"
          />
          {sp.fav && <input type="hidden" name="fav" value={sp.fav} />}
          {sp.archived && <input type="hidden" name="archived" value={sp.archived} />}
        </label>
        <Dropdown
          name="track"
          defaultValue={sp.track ?? ''}
          aria-label="Statut de suivi"
          submitOnChange
          className="min-w-40"
          options={[
            { value: '', label: 'Tous les statuts' },
            ...TRACKING_STATUS.map((t) => ({ value: t, label: TRACKING_STATUS_LABEL[t] })),
          ]}
        />
        <Dropdown
          name="sort"
          defaultValue={sp.sort ?? 'updated'}
          aria-label="Trier"
          submitOnChange
          className="min-w-44"
          options={SORTS}
        />
        <button
          type="submit"
          className="h-10 rounded-full border border-border px-4 text-sm hover:text-text"
        >
          Appliquer
        </button>
        <nav aria-label="Filtres" className="flex flex-wrap gap-2">
          <Link
            href={link({ fav: undefined, archived: undefined })}
            className={chip(!sp.fav && !sp.archived)}
          >
            En cours
          </Link>
          <Link href={link({ fav: '1', archived: undefined })} className={chip(sp.fav === '1')}>
            Favoris
          </Link>
          <Link
            href={link({ archived: '1', fav: undefined })}
            className={chip(sp.archived === '1')}
          >
            Archivés
          </Link>
        </nav>
      </form>

      {error ? (
        <EmptyState
          icon={Car}
          title="Impossible de charger vos dossiers"
          description="Vérifiez votre connexion puis rechargez la page."
        />
      ) : cases.length === 0 ? (
        <EmptyState
          icon={Car}
          title={filtered ? 'Aucun dossier ne correspond' : 'Aucun véhicule pour l’instant'}
          description={
            filtered
              ? 'Modifiez la recherche ou les filtres.'
              : 'Ajoutez une annonce pour créer votre premier dossier.'
          }
          action={
            filtered ? (
              <LinkButton href="/vehicles" variant="secondary">
                Réinitialiser
              </LinkButton>
            ) : (
              <LinkButton href="/analyze">Analyser une voiture</LinkButton>
            )
          }
        />
      ) : (
        <>
          <CaseGrid cases={cases} covers={covers} />
          <p className="mt-4 text-center text-xs text-muted">
            Astuce : clic droit sur un dossier pour l’ouvrir ou le supprimer.
          </p>
        </>
      )}
    </>
  );
}
