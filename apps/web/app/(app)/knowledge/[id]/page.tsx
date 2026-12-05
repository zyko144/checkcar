import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { getKnowledge } from '@checkcar/api-client';
import { KnowledgeBody, SeverityBadge } from '@/components/knowledge/bits';
import { ReportButton } from '@/components/ops/client';
import { Card } from '@/components/ui/display';
import { getServerSupabase } from '@/lib/supabase/server';

export const metadata: Metadata = { title: 'Fiche' };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function KnowledgeItemPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const sb = await getServerSupabase();
  if (!UUID.test(id) || !sb) notFound();
  const k = await getKnowledge(sb, id);
  if (!k || k.status !== 'published') notFound();
  return (
    <>
      <Link
        href="/knowledge"
        className="mb-4 inline-flex items-center gap-1 text-sm text-muted hover:text-text"
      >
        <ArrowLeft className="size-4" aria-hidden /> Base de connaissances
      </Link>
      <div className="mb-6 space-y-2">
        <SeverityBadge s={k.severity} />
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{k.title}</h1>
      </div>
      <Card className="max-w-3xl">
        <KnowledgeBody k={k} />
      </Card>
      <div className="mt-4 max-w-3xl text-right">
        <ReportButton targetType="knowledge_item" targetId={k.id} />
      </div>
    </>
  );
}
