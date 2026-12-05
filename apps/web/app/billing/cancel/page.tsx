import type { Metadata } from 'next';
import Link from 'next/link';
import { buttonClass } from '@/components/ui/button';

export const metadata: Metadata = { title: 'Paiement annulé' };

export default async function Cancel({
  searchParams,
}: {
  searchParams: Promise<{ back?: string }>;
}) {
  const b = (await searchParams).back;
  const back = b?.startsWith('/') && !b.startsWith('//') ? b : '/pricing';
  return (
    <main className="mx-auto grid min-h-dvh max-w-md place-items-center px-4 text-center">
      <div className="space-y-4">
        <h1 className="text-2xl font-bold">Paiement annulé</h1>
        <p className="text-muted">
          Aucun montant n’a été débité. Vous pouvez reprendre quand vous voulez.
        </p>
        <Link href={back} className={buttonClass('secondary')}>
          Retour
        </Link>
      </div>
    </main>
  );
}
