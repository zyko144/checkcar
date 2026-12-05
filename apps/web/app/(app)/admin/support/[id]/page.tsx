import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTicket, supportCaseMetadata } from '@checkcar/api-client';
import { TICKET_CATEGORY_LABEL } from '@checkcar/domain';
import { AdminNav } from '@/components/ops/admin-nav';
import { TicketReply, TicketStatusControl } from '@/components/ops/client';
import { TicketThread } from '@/components/ops/ticket-thread';
import { PageHeader } from '@/components/ui/display';
import { getServerSupabase } from '@/lib/supabase/server';

export const metadata: Metadata = { title: 'Ticket' };

export default async function AdminTicket({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const sb = await getServerSupabase();
  const t = sb && /^[0-9a-f-]{36}$/.test(id) ? await getTicket(sb, id).catch(() => null) : null;
  if (!sb || !t) notFound();
  const meta = t.ticket.case_id
    ? await supportCaseMetadata(sb, t.ticket.case_id).catch(() => null)
    : null;
  return (
    <>
      <PageHeader
        title={t.ticket.subject}
        description={`${TICKET_CATEGORY_LABEL[t.ticket.category]} · ouvert le ${new Date(t.ticket.created_at).toLocaleString('fr-FR')}`}
      />
      <AdminNav current="/admin/support" />
      <div className="grid gap-8 lg:grid-cols-[1fr_320px]">
        <div className="space-y-6">
          <TicketThread messages={t.messages} staffView />
          <TicketReply id={t.ticket.id} staff />
        </div>
        <aside className="space-y-5">
          <TicketStatusControl
            id={t.ticket.id}
            status={t.ticket.status}
            priority={t.ticket.priority}
          />
          <section className="space-y-2 rounded-2xl border border-white/5 bg-surface/70 p-4 text-sm">
            <h2 className="font-semibold">Diagnostic du dossier lié</h2>
            {!meta ? (
              <p className="text-muted">Aucun dossier lié.</p>
            ) : (
              <pre className="overflow-auto whitespace-pre-wrap text-xs text-muted">
                {JSON.stringify(meta, null, 1)}
              </pre>
            )}
            <p className="text-xs text-muted">
              Métadonnées uniquement : compteurs et états. Le contenu du dossier et des documents
              reste privé.
            </p>
          </section>
        </aside>
      </div>
    </>
  );
}
