import { redirect } from 'next/navigation';
import { AppShell } from '@/components/app-shell';
import { getOrgContext, getSessionUser } from '@/lib/supabase/server';

export default async function ProLayout({ children }: { children: React.ReactNode }) {
  const user = await getSessionUser();
  if (!user) redirect('/login?next=/pro');
  const { orgs, active } = await getOrgContext(user.id);
  return (
    <AppShell variant="pro" user={user} orgs={orgs} activeOrgId={active?.id}>
      {children}
    </AppShell>
  );
}
