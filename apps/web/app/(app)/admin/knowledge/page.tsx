import type { Metadata } from 'next';
import Link from 'next/link';
import { BookOpen } from 'lucide-react';
import { listKnowledge } from '@checkcar/api-client';
import {
  KNOWLEDGE_STATUS,
  KNOWLEDGE_STATUS_LABEL,
  needsRevalidation,
  type KnowledgeStatus,
} from '@checkcar/domain';
import { KnowledgeCard } from '@/components/knowledge/bits';
import { LinkButton } from '@/components/ui/button';
import { EmptyState, PageHeader } from '@/components/ui/display';
import { getServerSupabase } from '@/lib/supabase/server';
import { cn } from '@/lib/cn';

export const metadata: Metadata = { title: 'Back-office · Connaissances' };

export default async function AdminKnowledgePage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; q?: string }>;
}) {
  const { status, q } = await searchParams;
  const st = (KNOWLEDGE_STATUS as readonly string[]).includes(status ?? '')
    ? (status as KnowledgeStatus)
    : undefined;
  const sb = await getServerSupabase();
  const all = sb ? await listKnowledge(sb, { search: q, limit: 300 }).catch(() => []) : [];
  const items = st ? all.filter((k) => k.status === st) : all;
  const stale = all.filter(
    (k) => k.status === 'published' && needsRevalidation(k.verified_at),
  ).length;
  const count = (s: KnowledgeStatus) => all.filter((k) => k.status === s).length;
  const chip = (active: boolean) =>
    cn(
      'rounded-full border px-3 py-1.5 text-sm',
      active ? 'border-primary bg-primary/15' : 'border-border text-muted hover:text-text',
    );

  return (
    <>
      <PageHeader
        title="Back-office · Connaissances"
        description="Rédaction, sources, relecture et publication des fiches. Seules les fiches publiées sont visibles des utilisateurs."
        actions={<LinkButton href="/admin/knowledge/new">+ Nouvelle fiche</LinkButton>}
      />
      {stale > 0 && (
        <p className="mb-4 rounded-md border border-warning/40 bg-warning/10 p-3 text-sm">
          {stale} fiche(s) publiée(s) à revalider (vérification de plus de 18 mois).
        </p>
      )}
      <nav aria-label="Statut" className="mb-6 flex flex-wrap gap-2">
        <Link href="/admin/knowledge" className={chip(!st)}>
          Toutes ({all.length})
        </Link>
        {KNOWLEDGE_STATUS.map((s) => (
          <Link key={s} href={`/admin/knowledge?status=${s}`} className={chip(st === s)}>
            {KNOWLEDGE_STATUS_LABEL[s]} ({count(s)})
          </Link>
        ))}
      </nav>
      {items.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title="Aucune fiche"
          description="Créez une fiche : titre, véhicules concernés, contenu, puis au moins une source qualifiée avant la relecture."
          action={<LinkButton href="/admin/knowledge/new">Nouvelle fiche</LinkButton>}
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {items.map((k) => (
            <KnowledgeCard key={k.id} k={k} href={`/admin/knowledge/${k.id}`} showStatus />
          ))}
        </div>
      )}
    </>
  );
}
