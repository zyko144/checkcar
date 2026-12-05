import type { Metadata } from 'next';
import Link from 'next/link';
import { Logo } from '@/components/logo';
import { SeverityBadge } from '@/components/knowledge/bits';
import { publicGuides } from '@/server/public-knowledge';

export const revalidate = 3600;
export const metadata: Metadata = {
  title: 'Guides : acheter une voiture d’occasion',
  description:
    'Contrôle technique, gage, HistoVec, vices cachés, garanties, carte grise : les règles à connaître, avec leurs sources officielles.',
  alternates: { canonical: '/guides' },
};

export default async function GuidesPage() {
  const guides = await publicGuides();
  return (
    <main id="main" className="mx-auto max-w-4xl px-4 py-10">
      <Link href="/" aria-label="Accueil Veyro">
        <Logo />
      </Link>
      <h1 className="mt-8 text-3xl font-semibold tracking-tight">
        Acheter une voiture d’occasion : les guides
      </h1>
      <p className="mt-3 text-muted">
        Les règles à connaître avant de signer, chacune avec ses sources officielles.
      </p>
      {guides.length === 0 ? (
        <p className="mt-10 text-muted">Les premiers guides sont en cours de relecture.</p>
      ) : (
        <ul className="mt-8 grid gap-3 sm:grid-cols-2">
          {guides.map((g) => (
            <li key={g.id}>
              <Link
                href={`/guides/${g.id}`}
                className="lift block h-full rounded-2xl border border-white/5 bg-surface/70 p-5 hover:border-primary/50"
              >
                <SeverityBadge s={g.severity} />
                <p className="mt-2 font-semibold">{g.title}</p>
                <p className="mt-1 line-clamp-3 text-sm text-muted">{g.summary}</p>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-12 rounded-2xl border border-primary/30 bg-primary/10 p-6">
        <p className="font-semibold">Vous avez repéré une voiture ?</p>
        <p className="mt-1 text-sm text-muted">
          Veyro organise votre dossier, vérifie la cohérence de l’annonce et vous guide pendant la
          visite. Gratuit pendant la bêta.
        </p>
        <Link
          href="/signup"
          className="mt-4 inline-flex h-10 items-center rounded-md bg-action px-4 text-sm font-medium text-on-action"
        >
          Créer mon dossier
        </Link>
      </div>
    </main>
  );
}
