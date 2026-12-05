import { Suspense } from 'react';
import type { Metadata } from 'next';
import { AuthForm } from '@/components/auth-form';

export const metadata: Metadata = { title: 'Nouveau mot de passe' };

/** Atteinte via le lien e-mail (session ouverte par /auth/callback) ou depuis les paramètres. */
export default function ResetPasswordPage() {
  return (
    <>
      <h1 className="text-2xl font-semibold">Nouveau mot de passe</h1>
      <p className="mb-6 mt-1 text-sm text-muted">
        Choisissez un nouveau mot de passe pour votre compte.
      </p>
      <Suspense>
        <AuthForm mode="reset" />
      </Suspense>
    </>
  );
}
