import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { orgStats } from '@checkcar/api-client';
import { ORG_ROLE_LABEL, TRACKING_STATUS, TRACKING_STATUS_LABEL } from '@checkcar/domain';
import { StatTile } from '@/components/pro/stat-tile';
import { Card, PageHeader, Table } from '@/components/ui/display';
import { proContext } from '@/lib/pro';
import { cn } from '@/lib/cn';

export const metadata: Metadata = { title: 'Statistiques' };
const PERIODS = [7, 30, 90] as const;

export default async function StatsPage({
  searchParams,
}: {
  searchParams: Promise<{ days?: string }>;
}) {
  const sp = await searchParams;
  const days = PERIODS.find((p) => String(p) === sp.days) ?? 30;
  const ctx = await proContext();
  if (!ctx?.active) redirect('/pro');
  const s = await orgStats(ctx.sb, ctx.active.id, days).catch(() => null);
  if (!s) return <Card>Statistiques indisponibles pour le moment.</Card>;
  const open = s.cases.active + s.cases.draft;

  return (
    <>
      <PageHeader
        title="Statistiques d’activité"
        description="Comptes réels issus de vos dossiers. Aucune estimation, aucune projection."
        actions={
          <nav className="flex gap-1" aria-label="Période">
            {PERIODS.map((p) => (
              <Link
                key={p}
                href={`/pro/stats?days=${p}`}
                className={cn(
                  'rounded-full border px-3 py-1.5 text-sm',
                  p === days
                    ? 'border-action bg-action text-on-action'
                    : 'border-border text-muted',
                )}
              >
                {p} j
              </Link>
            ))}
          </nav>
        }
      />
      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatTile label={`Dossiers créés (${days} j)`} value={s.cases.created_period} />
          <StatTile label={`Analyses produites (${days} j)`} value={s.analyses_period} />
          <StatTile label={`Visites terminées (${days} j)`} value={s.visits_completed_period} />
          <StatTile label="Documents stockés" value={s.documents_total} />
        </div>
        <Card className="space-y-3">
          <h2 className="font-semibold">Parc en cours ({open})</h2>
          <ul className="space-y-2">
            {TRACKING_STATUS.map((t) => {
              const n = s.cases.by_tracking[t] ?? 0;
              return (
                <li key={t} className="grid grid-cols-[10rem_1fr_3rem] items-center gap-3 text-sm">
                  <span>{TRACKING_STATUS_LABEL[t]}</span>
                  <span className="h-2 overflow-hidden rounded-full bg-bg-elevated">
                    <span
                      className="block h-full bg-action"
                      style={{ width: `${open ? (n / open) * 100 : 0}%` }}
                    />
                  </span>
                  <span className="text-right tabular-nums">{n}</span>
                </li>
              );
            })}
          </ul>
          <p className="text-xs text-muted">
            {s.cases.incomplete} dossier(s) incomplet(s) · {s.cases.unassigned} non affecté(s) ·{' '}
            {s.cases.archived} archivé(s)
          </p>
        </Card>
        <Table
          caption="Activité par membre"
          head={[
            'Membre',
            'Rôle',
            'Dossiers affectés',
            `Créés (${days} j)`,
            `Analyses (${days} j)`,
            `Visites (${days} j)`,
          ]}
          rows={s.members.map((m) => [
            m.name,
            ORG_ROLE_LABEL[m.role],
            m.assigned,
            m.created,
            m.analyses,
            m.visits,
          ])}
        />
      </div>
    </>
  );
}
