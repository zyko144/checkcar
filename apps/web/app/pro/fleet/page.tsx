import type { Metadata } from 'next';
import { Dropdown } from '@/components/ui/dropdown';
import Link from 'next/link';
import { Upload, Warehouse } from 'lucide-react';
import { listCases, orgStats } from '@checkcar/api-client';
import {
  canOrg,
  caseCompleteness,
  caseTitle,
  formatKm,
  formatPrice,
  REQUIRED_FIELDS,
  TRACKING_STATUS,
  TRACKING_STATUS_LABEL,
  type TrackingStatus,
} from '@checkcar/domain';
import { AssignSelect } from '@/components/pro/assign-select';
import { LinkButton } from '@/components/ui/button';
import { Badge, EmptyState, PageHeader, Table } from '@/components/ui/display';
import { proContext } from '@/lib/pro';
import { redirect } from 'next/navigation';

export const metadata: Metadata = { title: 'Parc automobile' };
type SP = { q?: string; status?: string; track?: string; assignee?: string; incomplete?: string };

export default async function FleetPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const ctx = await proContext();
  if (!ctx?.active) redirect('/pro');
  const { sb, active, user } = ctx;
  const manage = canOrg(active.role, 'members.manage');
  const status =
    sp.status === 'active' || sp.status === 'draft' || sp.status === 'archived'
      ? sp.status
      : 'open';
  const [all, stats] = await Promise.all([
    listCases(sb, {
      scope: { kind: 'organization', id: active.id },
      status,
      search: sp.q,
      tracking: (TRACKING_STATUS as readonly string[]).includes(sp.track ?? '')
        ? (sp.track as TrackingStatus)
        : undefined,
      limit: 500,
    }).catch(() => null),
    orgStats(sb, active.id).catch(() => null),
  ]);
  const members = (stats?.members ?? []).filter((m) => m.role !== 'viewer');
  const nameOf = (id: string | null) =>
    id ? (stats?.members.find((m) => m.user_id === id)?.name ?? 'Ancien membre') : '—';
  const cases = (all ?? []).filter(
    (c) =>
      (!sp.incomplete || REQUIRED_FIELDS.some((f) => c[f] == null)) &&
      (!sp.assignee ||
        (sp.assignee === 'none'
          ? !c.assigned_to
          : sp.assignee === 'me'
            ? c.assigned_to === user.id
            : c.assigned_to === sp.assignee)),
  );
  const sel = 'h-10 rounded-md border border-border bg-surface px-3 text-sm';

  return (
    <>
      <PageHeader
        title="Parc automobile"
        description={`${cases.length} véhicule(s) affiché(s)`}
        actions={
          canOrg(active.role, 'case.create') && (
            <>
              <LinkButton href="/pro/import" variant="dark">
                <Upload className="size-4" aria-hidden /> Importer
              </LinkButton>
              <LinkButton href={`/analyze?org=${active.id}`}>+ Ajouter</LinkButton>
            </>
          )
        }
      />
      <form action="/pro/fleet" className="mb-5 flex flex-wrap gap-2">
        <input
          name="q"
          defaultValue={sp.q}
          placeholder="Marque, modèle…"
          aria-label="Rechercher"
          className={`${sel} min-w-48 flex-1`}
        />
        <Dropdown
          name="status"
          defaultValue={status}
          aria-label="Statut du dossier"
          className="min-w-36"
          options={[
            { value: 'open', label: 'En cours' },
            { value: 'active', label: 'Actifs' },
            { value: 'draft', label: 'Brouillons' },
            { value: 'archived', label: 'Archivés' },
          ]}
        />
        <Dropdown
          name="track"
          defaultValue={sp.track ?? ''}
          aria-label="Suivi"
          className="min-w-40"
          options={[
            { value: '', label: 'Tous suivis' },
            ...TRACKING_STATUS.map((t) => ({ value: t, label: TRACKING_STATUS_LABEL[t] })),
          ]}
        />
        <Dropdown
          name="assignee"
          defaultValue={sp.assignee ?? ''}
          aria-label="Affectation"
          className="min-w-40"
          options={[
            { value: '', label: 'Toute l’équipe' },
            { value: 'me', label: 'Mes dossiers' },
            { value: 'none', label: 'Non affectés' },
            ...members.map((m) => ({ value: m.user_id, label: m.name })),
          ]}
        />
        <label className={`${sel} inline-flex items-center gap-2`}>
          <input type="checkbox" name="incomplete" value="1" defaultChecked={!!sp.incomplete} />{' '}
          Incomplets
        </label>
        <button
          type="submit"
          className="h-10 rounded-md bg-action px-4 text-sm font-medium text-on-action hover:bg-action-hover"
        >
          Filtrer
        </button>
      </form>
      {all === null ? (
        <EmptyState
          icon={Warehouse}
          title="Chargement impossible"
          description="Vérifiez votre connexion puis rechargez la page."
        />
      ) : (
        <Table
          caption="Parc automobile"
          head={['Véhicule', 'Prix · km', 'Suivi', 'Dossier', 'Affecté à', 'Activité']}
          rows={cases.map((c) => {
            const comp = caseCompleteness(c, c.photoCount);
            return [
              <Link
                key="t"
                href={`/vehicles/${c.id}`}
                className="font-medium text-primary-light hover:underline"
              >
                {caseTitle(c)}
              </Link>,
              `${formatPrice(c.price_eur)} · ${formatKm(c.mileage_km)}`,
              TRACKING_STATUS_LABEL[c.tracking_status],
              <span key="d" className="inline-flex items-center gap-2">
                {comp.percent} %
                {REQUIRED_FIELDS.some((f) => c[f] == null) && (
                  <Badge tone="warning">Incomplet</Badge>
                )}
                {c.status === 'draft' && <Badge tone="neutral">Brouillon</Badge>}
              </span>,
              manage ? (
                <AssignSelect key="a" caseId={c.id} value={c.assigned_to} members={members} />
              ) : (
                nameOf(c.assigned_to)
              ),
              new Date(c.updated_at).toLocaleDateString('fr-FR'),
            ];
          })}
          empty={
            <EmptyState
              icon={Warehouse}
              title="Aucun véhicule"
              description="Aucun dossier ne correspond, ou le parc est vide."
            />
          }
        />
      )}
    </>
  );
}
