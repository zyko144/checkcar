import Link from 'next/link';
import { Suspense } from 'react';
import type { Metadata } from 'next';
import { AuthForm } from '@/components/auth-form';

export const metadata: Metadata = { title: 'Mot de passe oublié' };

export default function ForgotPasswordPage() {
  return (
    <>
      <h1 className="text-2xl font-semibold">Mot de passe oublié</h1>
      <p className="mb-6 mt-1 text-sm text-muted">
        Indiquez votre e-mail, nous vous envoyons un lien de réinitialisation.
      </p>
      <Suspense>
        <AuthForm mode="forgot" />
      </Suspense>
      <p className="mt-6 text-center text-sm">
        <Link href="/login" className="text-primary-light hover:underline">
          Retour à la connexion
        </Link>
      </p>
    </>
  );
}
