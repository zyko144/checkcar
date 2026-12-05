import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { canOrg, ORG_ACTIONS, ORG_ROLE_LABEL, ORG_ROLES } from '@checkcar/domain';
import { OrgSettingsForm } from '@/components/pro/org-settings-form';
import { Card, PageHeader, Table } from '@/components/ui/display';
import { proContext } from '@/lib/pro';

export const metadata: Metadata = { title: 'Paramètres de l’organisation' };

const ACTION_LABEL: Record<(typeof ORG_ACTIONS)[number], string> = {
  'case.read': 'Consulter le parc',
  'case.create': 'Ajouter des véhicules',
  'case.update': 'Modifier un dossier',
  'case.delete': 'Supprimer un dossier',
  'case.analyze': 'Lancer une analyse',
  'share.manage': 'Partager un rapport',
  'members.manage': 'Gérer l’équipe et les affectations',
  'billing.manage': 'Gérer l’abonnement',
  'org.delete': 'Supprimer l’organisation',
};
const cell = (r: (typeof ORG_ROLES)[number], a: (typeof ORG_ACTIONS)[number]) =>
  canOrg(r, a) ? '✓' : canOrg(r, a, { isAssigned: true }) ? 'Si affecté' : '—';

export default async function ProSettings() {
  const ctx = await proContext();
  if (!ctx?.active) redirect('/pro');
  const { active } = ctx;
  return (
    <>
      <PageHeader
        title="Paramètres"
        description={`${active.name} · votre rôle : ${ORG_ROLE_LABEL[active.role]}`}
      />
      <div className="space-y-6">
        <Card className="space-y-3">
          <h2 className="font-semibold">Organisation</h2>
          {canOrg(active.role, 'members.manage') ? (
            <OrgSettingsForm orgId={active.id} name={active.name} />
          ) : (
            <p className="text-sm text-muted">
              Seuls les propriétaires et administrateurs modifient ces paramètres.
            </p>
          )}
          <p className="text-sm">
            <Link href="/pro/team" className="text-primary-light hover:underline">
              Équipe et invitations
            </Link>{' '}
            ·{' '}
            <Link href="/pro/billing" className="text-primary-light hover:underline">
              Abonnement
            </Link>
          </p>
        </Card>
        <Table
          caption="Permissions par rôle"
          head={['Action', ...ORG_ROLES.map((r) => ORG_ROLE_LABEL[r])]}
          rows={ORG_ACTIONS.map((a) => [ACTION_LABEL[a], ...ORG_ROLES.map((r) => cell(r, a))])}
        />
      </div>
    </>
  );
}
