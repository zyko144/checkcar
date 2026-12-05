import { redirect } from 'next/navigation';
import { AppShell } from '@/components/app-shell';
import { myPlatformRoles } from '@checkcar/api-client';
import { getServerSupabase, getSessionUser } from '@/lib/supabase/server';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await getSessionUser();
  if (!user) redirect('/login'); // proxy.ts protège déjà ; double sécurité côté serveur
  const sb = await getServerSupabase();
  const roles = sb ? await myPlatformRoles(sb, user.id).catch(() => []) : [];
  return (
    <AppShell variant="app" user={user} showAdmin={roles.some((r) => r !== 'support')}>
      {children}
    </AppShell>
  );
}
