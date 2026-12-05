import { cookies } from 'next/headers';
import { createServerClient } from '@supabase/ssr';
import type { OrgRole } from '@checkcar/domain';
import { ACTIVE_ORG_COOKIE, supabaseConfig } from './config';

/** Client serveur porteur du JWT de l'utilisateur : toutes les requêtes passent par la RLS. */
export async function getServerSupabase() {
  const c = supabaseConfig();
  if (!c) return null;
  const store = await cookies();
  return createServerClient(c.url, c.anonKey, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        try {
          list.forEach(({ name, value, options }) => store.set(name, value, options));
        } catch {
          // appelé depuis un Server Component : le rafraîchissement est fait par proxy.ts
        }
      },
    },
  });
}

export type SessionUser = {
  id: string;
  email: string;
  displayName: string;
  accountType: 'individual' | 'professional';
  /** Sections déjà présentées (fenêtre d'introduction vue une fois par compte). */
  introsSeen: string[];
};
export type OrgMembership = { id: string; name: string; role: OrgRole };

/** Utilisateur courant + profil (null si non connecté ou non configuré). */
export async function getSessionUser(): Promise<SessionUser | null> {
  const sb = await getServerSupabase();
  if (!sb) return null;
  const { data } = await sb.auth.getUser();
  if (!data.user) return null;
  const { data: p } = await sb
    .from('profiles')
    .select('display_name, account_type, preferences')
    .eq('id', data.user.id)
    .single();
  return {
    id: data.user.id,
    email: data.user.email ?? '',
    displayName: p?.display_name || data.user.email?.split('@')[0] || '',
    accountType: p?.account_type ?? 'individual',
    introsSeen: Array.isArray((p?.preferences as { intros_seen?: unknown } | null)?.intros_seen)
      ? ((p!.preferences as { intros_seen: unknown[] }).intros_seen.filter(
          (x) => typeof x === 'string',
        ) as string[])
      : [],
  };
}

/** Organisations de l'utilisateur et organisation active (cookie, sinon la première). */
export async function getOrgContext(userId: string) {
  const sb = await getServerSupabase();
  if (!sb) return { orgs: [] as OrgMembership[], active: null };
  const { data } = await sb
    .from('organization_members')
    .select('role, organizations(id, name)')
    .eq('user_id', userId)
    .eq('status', 'active');
  type Row = { role: OrgRole; organizations: { id: string; name: string } | null };
  const orgs: OrgMembership[] = ((data ?? []) as unknown as Row[])
    .filter((r) => r.organizations)
    .map((r) => ({ id: r.organizations!.id, name: r.organizations!.name, role: r.role }))
    .sort((a, b) => a.name.localeCompare(b.name, 'fr'));
  const wanted = (await cookies()).get(ACTIVE_ORG_COOKIE)?.value;
  return { orgs, active: orgs.find((o) => o.id === wanted) ?? orgs[0] ?? null };
}
