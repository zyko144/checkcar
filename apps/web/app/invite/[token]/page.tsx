import type { Metadata } from 'next';
import Link from 'next/link';
import { Users } from 'lucide-react';
import { AcceptInvite } from '@/components/account/team';
import { LinkButton } from '@/components/ui/button';
import { Logo } from '@/components/logo';
import { getSessionUser } from '@/lib/supabase/server';

export const metadata: Metadata = { title: 'Invitation', robots: { index: false } };

export default async function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const user = await getSessionUser();
  const next = encodeURIComponent(`/invite/${token}`);

  return (
    <main id="main" className="grid min-h-dvh place-items-center px-4">
      <div className="w-full max-w-md text-center">
        <Logo className="mb-8 justify-center text-xl" />
        <div className="rounded-xl border border-border bg-surface p-8">
          <Users className="mx-auto mb-3 size-10 text-primary" aria-hidden />
          <h1 className="text-xl font-semibold">Invitation à rejoindre une équipe</h1>
          {user ? (
            <>
              <p className="mb-6 mt-2 text-sm text-muted">
                Vous êtes connecté en tant que <span className="text-text">{user.email}</span>.
                L’invitation doit avoir été envoyée à cette adresse.
              </p>
              <AcceptInvite token={token} />
            </>
          ) : (
            <>
              <p className="mb-6 mt-2 text-sm text-muted">
                Connectez-vous ou créez un compte avec l’adresse e-mail invitée pour rejoindre
                l’organisation.
              </p>
              <div className="flex flex-col gap-2">
                <LinkButton href={`/login?next=${next}`} size="lg">
                  Se connecter
                </LinkButton>
                <LinkButton href={`/signup?next=${next}`} size="lg" variant="secondary">
                  Créer un compte
                </LinkButton>
              </div>
            </>
          )}
        </div>
        <Link href="/" className="mt-6 inline-block text-sm text-muted hover:text-text">
          Retour à l’accueil
        </Link>
      </div>
    </main>
  );
}
