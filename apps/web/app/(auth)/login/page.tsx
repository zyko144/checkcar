import Link from 'next/link';
import type { Metadata } from 'next';
import { AuthForm } from '@/components/auth-form';

export const metadata: Metadata = { title: 'Connexion' };

export default function LoginPage() {
  return (
    <>
      <h1 className="text-2xl font-semibold">Connexion</h1>
      <p className="mb-6 mt-1 text-sm text-muted">Retrouvez vos dossiers véhicules.</p>
      <AuthForm mode="login" />
      <p className="mt-6 text-center text-sm text-muted">
        Pas encore de compte ?{' '}
        <Link href="/signup" className="text-primary-light hover:underline">
          Créer un compte
        </Link>
      </p>
    </>
  );
}
