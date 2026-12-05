import type { Metadata } from 'next';
import Link from 'next/link';
import { CheckCircle2 } from 'lucide-react';
import { buttonClass } from '@/components/ui/button';

export const metadata: Metadata = { title: 'Paiement reçu' };

/** Simple retour de navigation : l'abonnement n'est activé QUE par le webhook vérifié. */
export default async function Success({
  searchParams,
}: {
  searchParams: Promise<{ back?: string; mock?: string }>;
}) {
  const sp = await searchParams;
  const back =
    sp.back?.startsWith('/') && !sp.back.startsWith('//') ? sp.back : '/settings/billing';
  return (
    <main className="mx-auto grid min-h-dvh max-w-md place-items-center px-4 text-center">
      <div className="ambient" aria-hidden />
      <div className="space-y-4">
        <CheckCircle2 className="mx-auto size-14 text-success" aria-hidden />
        <h1 className="text-2xl font-bold">Merci !</h1>
        <p className="text-muted">
          {sp.mock
            ? 'Mode test : abonnement activé sans paiement réel.'
            : 'Votre paiement a été transmis. L’abonnement s’active dès sa confirmation par notre prestataire, en général en quelques secondes.'}
        </p>
        <Link href={back} className={buttonClass('primary')}>
          Voir mon abonnement
        </Link>
      </div>
    </main>
  );
}
