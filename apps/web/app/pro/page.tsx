import type { Metadata } from 'next';
import Link from 'next/link';
import { Building2, Upload } from 'lucide-react';
import { listCases, orgStats } from '@checkcar/api-client';
import { canOrg, caseTitle, ORG_ROLE_LABEL } from '@checkcar/domain';
import { CreateOrgForm } from '@/components/account/forms';
import { StatTile } from '@/components/pro/stat-tile';
import { LinkButton } from '@/components/ui/button';
import { Card, PageHeader } from '@/components/ui/display';
import { proContext } from '@/lib/pro';

export const metadata: Metadata = { title: 'CheckCar Pro' };

export default async function ProHome() {
  const ctx = await proContext();
  if (!ctx?.active)
    return (
      <>
        <PageHeader
          title="Bienvenue sur CheckCar Pro"
          description="Créez votre organisation pour gérer votre parc et votre équipe."
        />
        <Card className="max-w-2xl">
          <Building2 className="mb-3 size-6 text-primary" aria-hidden />
          <CreateOrgForm />
          <p className="mt-3 text-xs text-muted">
            Vous en serez propriétaire et pourrez inviter vos collaborateurs.
          </p>
        </Card>
      </>
    );
  const { sb, active } = ctx;
  const [stats, recent] = await Promise.all([
    orgStats(sb, active.id).catch(() => null),
    listCases(sb, {
      scope: { kind: 'organization', id: active.id },
      status: 'open',
      limit: 6,
    }).catch(() => []),
  ]);

  return (
    <>
      <PageHeader
        title="Vue générale"
        description={`${active.name} · ${ORG_ROLE_LABEL[active.role]}`}
        actions={
          canOrg(active.role, 'case.create') && (
            <>
              <LinkButton href="/pro/import" variant="secondary">
                <Upload className="size-4" aria-hidden /> Importer un CSV
              </LinkButton>
              <LinkButton href={`/analyze?org=${active.id}`}>+ Ajouter un véhicule</LinkButton>
            </>
          )
        }
      />
      {!stats ? (
        <Card>Statistiques indisponibles pour le moment. Rechargez la page.</Card>
      ) : (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatTile
              label="Véhicules actifs"
              value={stats.cases.active}
              hint={`${stats.cases.draft} brouillon(s)`}
              href="/pro/fleet?status=active"
            />
            <StatTile
              label="Dossiers incomplets"
              value={stats.cases.incomplete}
              hint="Marque, modèle, année, km ou prix manquant"
              href="/pro/fleet?incomplete=1"
            />
            <StatTile
              label="Rapports produits (30 j)"
              value={stats.analyses_period}
              hint={`${stats.visits_completed_period} visite(s) terminée(s)`}
              href="/pro/stats"
            />
            <StatTile label="Partages actifs" value={stats.shares_active} href="/pro/shared" />
          </div>
          <div className="grid gap-6 lg:grid-cols-2">
            <Card className="space-y-3">
              <h2 className="font-semibold">Derniers dossiers</h2>
              {recent.length === 0 ? (
                <p className="text-sm text-muted">Aucun véhicule dans le parc pour l’instant.</p>
              ) : (
                <ul className="divide-y divide-border text-sm">
                  {recent.map((c) => (
                    <li key={c.id} className="flex justify-between gap-3 py-2">
                      <Link href={`/vehicles/${c.id}`} className="font-medium hover:underline">
                        {caseTitle(c)}
                      </Link>
                      <span className="text-muted">
                        {new Date(c.updated_at).toLocaleDateString('fr-FR')}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
              <Link href="/pro/fleet" className="text-sm text-primary-light hover:underline">
                Voir tout le parc →
              </Link>
            </Card>
            <Card className="space-y-3">
              <h2 className="font-semibold">Activité de l’équipe (30 j)</h2>
              <ul className="divide-y divide-border text-sm">
                {stats.members.map((m) => (
                  <li key={m.user_id} className="flex flex-wrap justify-between gap-2 py-2">
                    <span>
                      {m.name}{' '}
                      <span className="text-xs text-muted">· {ORG_ROLE_LABEL[m.role]}</span>
                    </span>
                    <span className="text-muted">
                      {m.created} créé(s) · {m.analyses} analyse(s) · {m.visits} visite(s)
                    </span>
                  </li>
                ))}
              </ul>
              <p className="text-xs text-muted">
                Comptes d’actions dans CheckCar, pas une mesure de performance commerciale.
              </p>
            </Card>
          </div>
        </div>
      )}
    </>
  );
}
