import type { Metadata } from 'next';
import { adminAuditLogs } from '@checkcar/api-client';
import { AdminNav } from '@/components/ops/admin-nav';
import { PageHeader } from '@/components/ui/display';
import { getServerSupabase } from '@/lib/supabase/server';

export const metadata: Metadata = { title: 'Administration — journal' };

export default async function AdminAudit() {
  const sb = await getServerSupabase();
  const logs = sb ? await adminAuditLogs(sb, 200).catch(() => []) : [];
  return (
    <>
      <PageHeader
        title="Journal des actions sensibles"
        description="200 dernières entrées. Aucune donnée sensible n’y est enregistrée."
      />
      <AdminNav current="/admin/audit" />
      <ul className="divide-y divide-white/5 rounded-2xl border border-white/5 bg-surface/70 text-sm">
        {logs.map((l) => (
          <li key={l.id} className="grid gap-1 px-4 py-2.5 sm:grid-cols-[11rem_14rem_1fr]">
            <span className="text-muted">{new Date(l.created_at).toLocaleString('fr-FR')}</span>
            <span className="font-medium">{l.action}</span>
            <span className="truncate text-xs text-muted">
              {l.target_type ?? ''} {l.target_id ?? ''}{' '}
              {Object.keys(l.metadata ?? {}).length ? JSON.stringify(l.metadata) : ''}
            </span>
          </li>
        ))}
      </ul>
    </>
  );
}
