import { notFound, redirect } from 'next/navigation';
import { myPlatformRoles } from '@checkcar/api-client';
import { getServerSupabase, getSessionUser } from '@/lib/supabase/server';

/** Back-office : réservé aux rôles plateforme (lus en base, jamais fournis par le client). Sinon : 404, rien n'est révélé. */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const [user, sb] = await Promise.all([getSessionUser(), getServerSupabase()]);
  const roles = user && sb ? await myPlatformRoles(sb, user.id).catch(() => []) : [];
  if (!roles.some((r) => r === 'editor' || r === 'reviewer' || r === 'admin' || r === 'support'))
    notFound();
  // admin / support : droits effectifs seulement avec une session vérifiée par MFA (aal2), aussi imposé en base
  if (sb && roles.some((r) => r === 'admin' || r === 'support')) {
    const { data } = await sb.auth.mfa.getAuthenticatorAssuranceLevel();
    if (data?.currentLevel !== 'aal2') redirect('/mfa?next=/admin');
  }
  return <>{children}</>;
}
