import type { Metadata } from 'next';
import Link from 'next/link';
import { listTickets } from '@checkcar/api-client';
import { TICKET_CATEGORY_LABEL, TICKET_STATUS_LABEL } from '@checkcar/domain';
import { AdminNav } from '@/components/ops/admin-nav';
import { Badge, EmptyState, PageHeader } from '@/components/ui/display';
import { getServerSupabase } from '@/lib/supabase/server';

export const metadata: Metadata = { title: 'Administration — support' };

export default async function AdminSupport({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const status = (await searchParams).status;
  const sb = await getServerSupabase();
  const tickets = sb
    ? await listTickets(sb, { status: status || undefined, limit: 200 }).catch(() => [])
    : [];
  return (
    <>
      <PageHeader
        title="Support"
        description="Tickets des utilisateurs. Les documents privés ne sont jamais ouverts depuis ici."
      />
      <AdminNav current="/admin/support" />
      <nav className="mb-4 flex gap-2 text-sm">
        {[
          ['', 'Tous'],
          ['open', 'Ouverts'],
          ['waiting_user', 'En attente utilisateur'],
          ['resolved', 'Résolus'],
          ['closed', 'Fermés'],
        ].map(([v, l]) => (
          <Link
            key={v}
            href={v ? `/admin/support?status=${v}` : '/admin/support'}
            className={`rounded-full px-3 py-1 ${status === v || (!status && !v) ? 'bg-black text-white ring-1 ring-primary/50' : 'text-muted hover:text-text'}`}
          >
            {l}
          </Link>
        ))}
      </nav>
      {tickets.length === 0 ? (
        <EmptyState title="Aucun ticket" />
      ) : (
        <ul className="divide-y divide-white/5 rounded-2xl border border-white/5 bg-surface/70">
          {tickets.map((t) => (
            <li key={t.id}>
              <Link
                href={`/admin/support/${t.id}`}
                className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 hover:bg-surface"
              >
                <span className="font-medium">{t.subject}</span>
                <span className="flex items-center gap-2 text-xs text-muted">
                  {t.priority === 'high' && <Badge tone="danger">Haute</Badge>}
                  <Badge tone="neutral">{TICKET_STATUS_LABEL[t.status]}</Badge>
                  {TICKET_CATEGORY_LABEL[t.category]} ·{' '}
                  {new Date(t.updated_at).toLocaleString('fr-FR')}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
