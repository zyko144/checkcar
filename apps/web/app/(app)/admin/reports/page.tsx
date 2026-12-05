import type { Metadata } from 'next';
import { listReports } from '@checkcar/api-client';
import { REPORT_REASON_LABEL } from '@checkcar/domain';
import { AdminNav } from '@/components/ops/admin-nav';
import { ReportActions } from '@/components/ops/client';
import { Badge, EmptyState, PageHeader } from '@/components/ui/display';
import { getServerSupabase } from '@/lib/supabase/server';

export const metadata: Metadata = { title: 'Administration — signalements' };

export default async function AdminReports() {
  const sb = await getServerSupabase();
  const reports = sb ? await listReports(sb).catch(() => []) : [];
  return (
    <>
      <PageHeader title="Signalements" />
      <AdminNav current="/admin/reports" />
      {reports.length === 0 ? (
        <EmptyState title="Aucun signalement" />
      ) : (
        <ul className="space-y-3">
          {reports.map((r) => (
            <li
              key={r.id}
              className="grid gap-4 rounded-2xl border border-white/5 bg-surface/70 p-4 md:grid-cols-[1fr_300px]"
            >
              <div className="space-y-1 text-sm">
                <p className="flex flex-wrap items-center gap-2 font-medium">
                  {REPORT_REASON_LABEL[r.reason]}{' '}
                  <Badge tone={r.status === 'open' ? 'warning' : 'neutral'}>{r.status}</Badge>
                </p>
                <p className="text-muted">
                  {r.target_type} {r.target_id ? `· ${r.target_id}` : ''} ·{' '}
                  {new Date(r.created_at).toLocaleString('fr-FR')}
                </p>
                {r.message && <p className="whitespace-pre-wrap">{r.message}</p>}
                {r.resolution_note && (
                  <p className="text-xs text-muted">Traitement : {r.resolution_note}</p>
                )}
              </div>
              {(r.status === 'open' || r.status === 'reviewing') && <ReportActions id={r.id} />}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
