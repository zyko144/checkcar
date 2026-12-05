import type { Metadata } from 'next';
import { Users } from 'lucide-react';
import { canOrg } from '@checkcar/domain';
import { TeamManager, type Invitation, type Member } from '@/components/account/team';
import { LinkButton } from '@/components/ui/button';
import { EmptyState, PageHeader } from '@/components/ui/display';
import { getOrgContext, getServerSupabase, getSessionUser } from '@/lib/supabase/server';

export const metadata: Metadata = { title: 'Équipe' };

export default async function TeamPage() {
  const user = await getSessionUser();
  const sb = await getServerSupabase();
  const { active } = user ? await getOrgContext(user.id) : { active: null };

  if (!user || !sb || !active)
    return (
      <>
        <PageHeader title="Équipe" />
        <EmptyState
          icon={Users}
          title="Aucune organisation"
          description="Créez d’abord votre organisation."
          action={<LinkButton href="/pro">Créer mon organisation</LinkButton>}
        />
      </>
    );

  const { data: rows } = await sb
    .from('organization_members')
    .select('user_id, role, created_at')
    .eq('organization_id', active.id)
    .eq('status', 'active')
    .order('created_at');
  const ids = (rows ?? []).map((r) => r.user_id);
  const [{ data: profiles }, { data: invitations }] = await Promise.all([
    sb
      .from('profiles')
      .select('id, display_name')
      .in('id', ids.length ? ids : ['00000000-0000-0000-0000-000000000000']),
    canOrg(active.role, 'members.manage')
      ? sb
          .from('organization_invitations')
          .select('id, email, role, expires_at')
          .eq('organization_id', active.id)
          .is('accepted_at', null)
          .is('revoked_at', null)
          .gt('expires_at', new Date().toISOString())
          .order('created_at', { ascending: false })
      : Promise.resolve({ data: [] }),
  ]);
  const names = new Map((profiles ?? []).map((p) => [p.id, p.display_name as string]));
  const members: Member[] = (rows ?? []).map(
    (r) => ({ ...r, display_name: names.get(r.user_id) ?? '' }) as Member,
  );

  return (
    <>
      <PageHeader title="Équipe" description={`Collaborateurs de ${active.name} et leurs rôles.`} />
      <TeamManager
        orgId={active.id}
        me={user.id}
        myRole={active.role}
        members={members}
        invitations={(invitations ?? []) as Invitation[]}
      />
    </>
  );
}
