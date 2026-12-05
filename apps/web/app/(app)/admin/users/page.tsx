import type { Metadata } from 'next';
import { adminSearch } from '@checkcar/api-client';
import { VERIFICATION_STATUS_LABEL, type OrgVerificationStatus } from '@checkcar/domain';
import { AdminNav } from '@/components/ops/admin-nav';
import { AdminAction } from '@/components/ops/client';
import { Badge, PageHeader } from '@/components/ui/display';
import { getServerSupabase, getSessionUser } from '@/lib/supabase/server';

export const metadata: Metadata = { title: 'Administration — utilisateurs' };
const ROLES = ['editor', 'reviewer', 'support', 'admin'] as const;

export default async function AdminUsers({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const q = (await searchParams).q ?? '';
  const [sb, me] = await Promise.all([getServerSupabase(), getSessionUser()]);
  const r = sb && q.trim().length >= 2 ? await adminSearch(sb, q).catch(() => null) : null;
  return (
    <>
      <PageHeader
        title="Utilisateurs et organisations"
        description="Recherche, suspension avec motif, rôles plateforme. Toutes les actions sont journalisées."
      />
      <AdminNav current="/admin/users" />
      <form className="mb-6 flex gap-2" action="/admin/users">
        <input
          name="q"
          defaultValue={q}
          placeholder="E-mail, nom, organisation, SIRET ou identifiant"
          aria-label="Rechercher"
          className="h-11 flex-1 rounded-md border border-border bg-surface px-3 text-sm"
        />
        <button className="h-11 rounded-md bg-action px-5 text-sm font-medium text-on-action">
          Rechercher
        </button>
      </form>
      {!r ? (
        <p className="text-sm text-muted">Tapez au moins 2 caractères.</p>
      ) : (
        <div className="space-y-8">
          <section className="space-y-3">
            <h2 className="text-lg font-semibold">Utilisateurs ({r.users.length})</h2>
            <ul className="space-y-3">
              {r.users.map((u) => (
                <li
                  key={u.id}
                  className="space-y-3 rounded-2xl border border-white/5 bg-surface/70 p-4"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium">{u.display_name || u.email}</span>
                    <span className="text-sm text-muted">{u.email}</span>
                    {u.suspended_at && <Badge tone="danger">Suspendu</Badge>}
                    {(u.roles ?? []).map((ro) => (
                      <Badge key={ro} tone="info">
                        {ro}
                      </Badge>
                    ))}
                  </div>
                  <p className="text-xs text-muted">
                    Inscrit le {new Date(u.created_at).toLocaleDateString('fr-FR')} · dernière
                    connexion{' '}
                    {u.last_sign_in_at
                      ? new Date(u.last_sign_in_at).toLocaleDateString('fr-FR')
                      : '—'}
                    {u.suspension_reason && ` · motif : ${u.suspension_reason}`}
                  </p>
                  {u.id !== me?.id && (
                    <div className="flex flex-wrap gap-2">
                      <AdminAction
                        label={u.suspended_at ? 'Réactiver' : 'Suspendre'}
                        danger={!u.suspended_at}
                        fn="admin_set_user_suspension"
                        args={{ p_user: u.id, p_suspend: !u.suspended_at }}
                      />
                      {ROLES.map((ro) => {
                        const has = (u.roles ?? []).includes(ro);
                        return (
                          <AdminAction
                            key={ro}
                            label={`${has ? 'Retirer' : 'Donner'} ${ro}`}
                            fn="admin_set_platform_role"
                            args={{ p_user: u.id, p_role: ro, p_grant: !has }}
                          />
                        );
                      })}
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </section>
          <section className="space-y-3">
            <h2 className="text-lg font-semibold">Organisations ({r.organizations.length})</h2>
            <ul className="space-y-3">
              {r.organizations.map((o) => (
                <li
                  key={o.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/5 bg-surface/70 p-4"
                >
                  <div className="space-y-1">
                    <p className="font-medium">
                      {o.name} {o.status === 'suspended' && <Badge tone="danger">Suspendue</Badge>}
                    </p>
                    <p className="text-xs text-muted">
                      {VERIFICATION_STATUS_LABEL[o.verification_status as OrgVerificationStatus]} ·{' '}
                      {o.members} membre(s) · SIRET {o.siret ?? '—'}
                    </p>
                  </div>
                  <AdminAction
                    label={o.status === 'suspended' ? 'Réactiver' : 'Suspendre'}
                    danger={o.status !== 'suspended'}
                    fn="admin_set_org_suspension"
                    args={{ p_org: o.id, p_suspend: o.status !== 'suspended' }}
                  />
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}
    </>
  );
}
