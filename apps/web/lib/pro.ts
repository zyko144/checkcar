import { getOrgContext, getServerSupabase, getSessionUser } from '@/lib/supabase/server';

/** Contexte Pro : utilisateur, organisation active (vérifiée côté base à chaque requête) et client RLS. */
export async function proContext() {
  const [user, sb] = await Promise.all([getSessionUser(), getServerSupabase()]);
  if (!user || !sb) return null;
  const { orgs, active } = await getOrgContext(user.id);
  return { user, sb, orgs, active };
}
