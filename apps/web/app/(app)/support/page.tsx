import type { Metadata } from 'next';
import Link from 'next/link';
import { listTickets } from '@checkcar/api-client';
import { TICKET_CATEGORY_LABEL, TICKET_STATUS_LABEL } from '@checkcar/domain';
import { NewTicketForm } from '@/components/ops/client';
import { Badge, PageHeader } from '@/components/ui/display';
import { getServerSupabase } from '@/lib/supabase/server';

export const metadata: Metadata = { title: 'Support' };

export default async function SupportPage({
  searchParams,
}: {
  searchParams: Promise<{ avis?: string }>;
}) {
  const feedback = (await searchParams).avis === '1';
  const sb = await getServerSupabase();
  const tickets = sb ? await listTickets(sb).catch(() => []) : [];
  return (
    <>
      <PageHeader
        title="Support"
        description="Une question, un problème ? L’équipe Veyro vous répond ici."
      />
      <div className="grid gap-8 lg:grid-cols-[1fr_380px]">
        <section className="space-y-4 rounded-2xl border border-white/5 bg-surface/70 p-5">
          <h2 className="text-lg font-semibold">
            {feedback ? 'Votre avis compte' : 'Nouvelle demande'}
          </h2>
          {feedback && (
            <p className="text-sm text-muted">
              Ce qui vous plaît, ce qui bloque, ce qui manque : tout aide à améliorer la bêta.
            </p>
          )}
          <NewTicketForm feedback={feedback} />
        </section>
        <section className="space-y-3">
          <h2 className="text-lg font-semibold">Mes demandes</h2>
          {tickets.length === 0 ? (
            <p className="text-sm text-muted">Aucune demande pour l’instant.</p>
          ) : (
            <ul className="space-y-2">
              {tickets.map((t) => (
                <li key={t.id}>
                  <Link
                    href={`/support/${t.id}`}
                    className="lift block rounded-xl border border-white/5 bg-surface/70 p-4 hover:border-primary/50"
                  >
                    <p className="font-medium">{t.subject}</p>
                    <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted">
                      <Badge
                        tone={
                          t.status === 'waiting_user'
                            ? 'info'
                            : t.status === 'open'
                              ? 'warning'
                              : 'neutral'
                        }
                      >
                        {TICKET_STATUS_LABEL[t.status]}
                      </Badge>
                      {TICKET_CATEGORY_LABEL[t.category]} ·{' '}
                      {new Date(t.updated_at).toLocaleDateString('fr-FR')}
                    </p>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
