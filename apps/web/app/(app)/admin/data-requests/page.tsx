import type { Metadata } from 'next';
import Link from 'next/link';
import { AdminNav } from '@/components/ops/admin-nav';
import { DataRequestActions } from '@/components/ops/client';
import { Badge, EmptyState, PageHeader } from '@/components/ui/display';
import { getServerSupabase } from '@/lib/supabase/server';

const daysSince = (d: string) => Math.floor((Date.now() - new Date(d).getTime()) / 86_400_000);

export const metadata: Metadata = { title: 'Administration — demandes RGPD' };

export default async function AdminDataRequests() {
  const sb = await getServerSupabase();
  const { data } = sb
    ? await sb
        .from('data_requests')
        .select('id, user_id, type, status, created_at')
        .in('status', ['pending', 'processing'])
        .order('created_at')
    : { data: [] };
  const rows = data ?? [];
  return (
    <>
      <PageHeader
        title="Demandes RGPD"
        description="À traiter sous 30 jours. L’export est en libre-service dans Paramètres ; la suppression est exécutée ici, de façon définitive."
      />
      <AdminNav current="/admin/data-requests" />
      {rows.length === 0 ? (
        <EmptyState title="Aucune demande en attente" />
      ) : (
        <ul className="space-y-3">
          {rows.map((r) => {
            const days = daysSince(r.created_at);
            return (
              <li
                key={r.id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white/5 bg-surface/70 p-4"
              >
                <div className="space-y-1 text-sm">
                  <p className="flex items-center gap-2 font-medium">
                    {r.type === 'deletion' ? 'Suppression de compte' : 'Export de données'}
                    <Badge tone={days >= 25 ? 'danger' : 'warning'}>J+{days}</Badge>
                  </p>
                  <Link
                    href={`/admin/users?q=${r.user_id}`}
                    className="text-xs text-primary-light hover:underline"
                  >
                    Voir l’utilisateur
                  </Link>
                </div>
                <DataRequestActions id={r.id} type={r.type} />
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
