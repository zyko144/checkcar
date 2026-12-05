import Link from 'next/link';
import { redirect } from 'next/navigation';
import { BadgeCheck } from 'lucide-react';
import { VERIFICATION_STATUS_LABEL, type OrgVerificationStatus } from '@checkcar/domain';
import { unreadNotifications } from '@checkcar/api-client';
import { AppShell } from '@/components/app-shell';
import { getOrgContext, getServerSupabase, getSessionUser } from '@/lib/supabase/server';

export default async function ProLayout({ children }: { children: React.ReactNode }) {
  const user = await getSessionUser();
  if (!user) redirect('/login?next=/pro');
  const { orgs, active } = await getOrgContext(user.id);
  let status: OrgVerificationStatus | null = null;
  const sb = await getServerSupabase();
  const unread = sb ? await unreadNotifications(sb).catch(() => 0) : 0;
  if (active) {
    const { data } = (await sb
      ?.from('organizations')
      .select('verification_status')
      .eq('id', active.id)
      .maybeSingle()) ?? { data: null };
    status = (data?.verification_status as OrgVerificationStatus) ?? null;
  }
  return (
    <AppShell
      variant="pro"
      user={user}
      introsSeen={user.introsSeen}
      orgs={orgs}
      activeOrgId={active?.id}
      unread={unread}
    >
      {status && status !== 'verified' && (
        <Link
          href="/pro/verification"
          className="mb-8 flex items-center gap-3 rounded-xl border border-primary/30 bg-primary/10 px-4 py-3 text-sm hover:border-primary/60"
        >
          <BadgeCheck className="size-5 shrink-0 text-primary-light" aria-hidden />
          <span className="flex-1">
            <span className="font-semibold">{VERIFICATION_STATUS_LABEL[status]}.</span>{' '}
            {status === 'pending'
              ? 'Nous examinons vos justificatifs.'
              : 'Faites vérifier votre entreprise (SIRET + Kbis) pour obtenir votre fiche publique et accéder aux offres Pro.'}
          </span>
          <span className="font-medium text-primary-light">
            {status === 'pending' ? 'Voir' : 'Commencer'} →
          </span>
        </Link>
      )}
      {children}
    </AppShell>
  );
}
