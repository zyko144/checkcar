import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { getTicket } from '@checkcar/api-client';
import { TICKET_STATUS_LABEL } from '@checkcar/domain';
import { TicketReply } from '@/components/ops/client';
import { TicketThread } from '@/components/ops/ticket-thread';
import { Badge, PageHeader } from '@/components/ui/display';
import { getServerSupabase } from '@/lib/supabase/server';

export const metadata: Metadata = { title: 'Demande de support' };

export default async function TicketPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const sb = await getServerSupabase();
  const t = sb && /^[0-9a-f-]{36}$/.test(id) ? await getTicket(sb, id).catch(() => null) : null;
  if (!t) notFound();
  return (
    <>
      <Link
        href="/support"
        className="mb-4 inline-flex items-center gap-1 text-sm text-muted hover:text-text"
      >
        <ArrowLeft className="size-4" aria-hidden /> Support
      </Link>
      <PageHeader
        title={t.ticket.subject}
        description={`Ouverte le ${new Date(t.ticket.created_at).toLocaleDateString('fr-FR')}`}
        actions={<Badge tone="neutral">{TICKET_STATUS_LABEL[t.ticket.status]}</Badge>}
      />
      <div className="space-y-6">
        <TicketThread messages={t.messages} />
        <TicketReply id={t.ticket.id} closed={t.ticket.status === 'closed'} />
      </div>
    </>
  );
}
