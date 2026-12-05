import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { DataRights, ProfileForm } from '@/components/account/forms';
import { EmailPreferences } from '@/components/ops/client';
import { Card, PageHeader } from '@/components/ui/display';
import { getServerSupabase, getSessionUser } from '@/lib/supabase/server';

export const metadata: Metadata = { title: 'Paramètres' };

export default async function SettingsPage() {
  const user = await getSessionUser();
  const sb = await getServerSupabase();
  if (!user || !sb) redirect('/login?next=/settings');

  const [{ data: profile }, { data: requests }] = await Promise.all([
    sb
      .from('profiles')
      .select('display_name, locale, account_type, preferences')
      .eq('id', user.id)
      .single(),
    sb
      .from('data_requests')
      .select('type, status, created_at')
      .in('status', ['pending', 'processing']),
  ]);

  return (
    <>
      <PageHeader title="Paramètres" description="Profil, sécurité et confidentialité." />
      <section aria-labelledby="profile" className="space-y-3">
        <h2 id="profile" className="text-lg font-semibold">
          Profil
        </h2>
        <Card>
          <p className="mb-4 text-sm text-muted">
            Connecté avec <span className="text-text">{user.email}</span>
          </p>
          <ProfileForm
            userId={user.id}
            profile={
              (profile as never) ?? { display_name: '', locale: 'fr', account_type: 'individual' }
            }
          />
        </Card>
      </section>

      <section aria-labelledby="security" className="mt-10 space-y-3">
        <h2 id="security" className="text-lg font-semibold">
          Sécurité
        </h2>
        <Card className="flex items-center justify-between gap-4">
          <div>
            <p className="font-medium">Mot de passe</p>
            <p className="text-sm text-muted">Modifiez le mot de passe de votre compte.</p>
          </div>
          <Link href="/reset-password" className="text-sm text-primary-light hover:underline">
            Changer
          </Link>
        </Card>
        <Card className="flex items-center justify-between gap-4">
          <div>
            <p className="font-medium">Double authentification</p>
            <p className="text-sm text-muted">
              Code temporaire depuis une application d’authentification.
            </p>
          </div>
          <Link href="/mfa?next=/settings" className="text-sm text-primary-light hover:underline">
            Configurer
          </Link>
        </Card>
      </section>

      <section aria-labelledby="emails" className="mt-10 space-y-3">
        <h2 id="emails" className="text-lg font-semibold">
          E-mails
        </h2>
        <Card>
          <EmailPreferences
            userId={user.id}
            prefs={(profile?.preferences as Record<string, unknown>) ?? {}}
          />
        </Card>
      </section>

      <section aria-labelledby="privacy" className="mt-10 space-y-3">
        <h2 id="privacy" className="text-lg font-semibold">
          Mes données
        </h2>
        <DataRights open={(requests ?? []) as never} />
      </section>
    </>
  );
}
