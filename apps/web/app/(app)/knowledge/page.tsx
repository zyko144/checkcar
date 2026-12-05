import type { Metadata } from 'next';
import { BookOpen, Search } from 'lucide-react';
import { listKnowledge } from '@checkcar/api-client';
import { KnowledgeCard } from '@/components/knowledge/bits';
import { EmptyState, PageHeader } from '@/components/ui/display';
import { getServerSupabase } from '@/lib/supabase/server';

export const metadata: Metadata = { title: 'Base de connaissances' };

export default async function KnowledgePage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; make?: string }>;
}) {
  const { q, make } = await searchParams;
  const sb = await getServerSupabase();
  let error = false;
  const items = sb
    ? await listKnowledge(sb, { search: q, make, status: 'published' }).catch(
        () => ((error = true), []),
      )
    : [];

  return (
    <>
      <PageHeader
        title="Base de connaissances"
        description="Points de vigilance documentés par marque, modèle et motorisation — relus et sourcés."
      />
      <form action="/knowledge" className="mb-6 flex flex-col gap-3 sm:flex-row">
        <label className="relative flex-1">
          <span className="sr-only">Rechercher</span>
          <Search
            className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted"
            aria-hidden
          />
          <input
            name="q"
            defaultValue={q}
            placeholder="Ex. courroie, boîte automatique, injecteurs…"
            className="h-10 w-full rounded-full border border-border bg-surface pl-9 pr-4 text-sm focus:border-primary focus:outline-none"
          />
        </label>
        <input
          name="make"
          defaultValue={make}
          aria-label="Marque"
          placeholder="Marque"
          className="h-10 rounded-full border border-border bg-surface px-4 text-sm focus:border-primary focus:outline-none sm:w-44"
        />
        <button className="h-10 rounded-full bg-action px-5 text-sm font-medium text-on-action hover:bg-action-hover">
          Rechercher
        </button>
      </form>
      {error ? (
        <EmptyState
          icon={BookOpen}
          title="Chargement impossible"
          description="Réessayez dans un instant."
        />
      ) : items.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title={
            q || make
              ? 'Aucune fiche ne correspond'
              : 'La base de connaissances est en cours de constitution'
          }
          description="Chaque fiche est rédigée, sourcée puis relue avant publication. L’absence de fiche ne signifie pas qu’un véhicule est fiable."
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {items.map((k) => (
            <KnowledgeCard key={k.id} k={k} href={`/knowledge/${k.id}`} />
          ))}
        </div>
      )}
    </>
  );
}
