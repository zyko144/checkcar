import Link from 'next/link';
import { Suspense } from 'react';
import type { Metadata } from 'next';
import { AuthForm } from '@/components/auth-form';

export const metadata: Metadata = { title: 'Inscription' };

export default function SignupPage() {
  return (
    <>
      <h1 className="text-2xl font-semibold">Créer un compte</h1>
      <p className="mb-6 mt-1 text-sm text-muted">
        Particulier ou professionnel, gratuit pour commencer.
      </p>
      <Suspense>
        <AuthForm mode="signup" />
      </Suspense>
      <p className="mt-6 text-center text-sm text-muted">
        Déjà inscrit ?{' '}
        <Link href="/login" className="text-primary-light hover:underline">
          Se connecter
        </Link>
      </p>
    </>
  );
}
