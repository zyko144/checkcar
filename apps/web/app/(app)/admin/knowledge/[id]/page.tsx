import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { getKnowledge, knowledgeHistory, myPlatformRoles } from '@checkcar/api-client';
import { KNOWLEDGE_STATUS_LABEL } from '@checkcar/domain';
import { KnowledgeEditor } from '@/components/knowledge/editor';
import { Card, PageHeader } from '@/components/ui/display';
import { getServerSupabase, getSessionUser } from '@/lib/supabase/server';

export const metadata: Metadata = { title: 'Back-office · Fiche' };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function AdminKnowledgeItemPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [sb, user] = await Promise.all([getServerSupabase(), getSessionUser()]);
  if (!sb || !user || (id !== 'new' && !UUID.test(id))) notFound();
  const [item, roles, history] = await Promise.all([
    id === 'new' ? null : getKnowledge(sb, id),
    myPlatformRoles(sb, user.id),
    id === 'new' ? [] : knowledgeHistory(sb, id),
  ]);
  if (id !== 'new' && !item) notFound();

  return (
    <>
      <Link
        href="/admin/knowledge"
        className="mb-4 inline-flex items-center gap-1 text-sm text-muted hover:text-text"
      >
        <ArrowLeft className="size-4" aria-hidden /> Back-office
      </Link>
      <PageHeader
        title={item ? item.title : 'Nouvelle fiche'}
        description="Ne publiez que des informations sourcées et vérifiées. En l’absence de source fiable : « information insuffisante »."
      />
      <KnowledgeEditor item={item} roles={roles} me={user.id} />
      {history.length > 0 && (
        <Card className="mt-6">
          <h2 className="mb-3 font-semibold">Historique</h2>
          <ul className="space-y-2 text-sm">
            {history.map((h) => (
              <li key={h.id} className="flex flex-wrap gap-2 text-muted">
                <span className="tabular-nums">
                  {new Date(h.created_at).toLocaleString('fr-FR')}
                </span>
                <span className="text-text">
                  {h.status_from ? `${KNOWLEDGE_STATUS_LABEL[h.status_from]} → ` : ''}
                  {KNOWLEDGE_STATUS_LABEL[h.status_to]}
                </span>
                {h.note && <span>· {h.note}</span>}
                {h.changed_by === user.id && <span>· vous</span>}
              </li>
            ))}
          </ul>
        </Card>
      )}
    </>
  );
}
