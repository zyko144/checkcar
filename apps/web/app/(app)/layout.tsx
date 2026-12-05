import { redirect } from 'next/navigation';
import { AppShell } from '@/components/app-shell';
import { getSessionUser } from '@/lib/supabase/server';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await getSessionUser();
  if (!user) redirect('/login'); // proxy.ts protège déjà ; double sécurité côté serveur
  return (
    <AppShell variant="app" user={user}>
      {children}
    </AppShell>
  );
}
