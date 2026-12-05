import { redirect } from 'next/navigation';
import { AppShell } from '@/components/app-shell';
import { myPlatformRoles, unreadNotifications } from '@checkcar/api-client';
import { adminHref } from '@/lib/nav';
import { getServerSupabase, getSessionUser } from '@/lib/supabase/server';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await getSessionUser();
  if (!user) redirect('/login'); // proxy.ts protège déjà ; double sécurité côté serveur
  const sb = await getServerSupabase();
  const [roles, unread] = sb
    ? await Promise.all([
        myPlatformRoles(sb, user.id).catch(() => []),
        unreadNotifications(sb).catch(() => 0),
      ])
    : [[], 0];
  return (
    <AppShell
      variant="app"
      user={user}
      introsSeen={user.introsSeen}
      adminHref={adminHref(roles)}
      unread={unread}
    >
      {children}
    </AppShell>
  );
}
