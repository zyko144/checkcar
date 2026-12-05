import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Logo } from '@/components/logo';
import { LEGAL } from '@/lib/legal';

export const dynamicParams = false;
export const generateStaticParams = () => Object.keys(LEGAL).map((doc) => ({ doc }));

export async function generateMetadata({
  params,
}: {
  params: Promise<{ doc: string }>;
}): Promise<Metadata> {
  return { title: LEGAL[(await params).doc]?.title ?? 'Informations légales' };
}

export default async function LegalPage({ params }: { params: Promise<{ doc: string }> }) {
  const d = LEGAL[(await params).doc];
  if (!d) notFound();
  return (
    <main className="mx-auto max-w-3xl px-4 py-10">
      <Link href="/" aria-label="Accueil CheckCar">
        <Logo />
      </Link>
      <h1 className="mt-8 text-3xl font-semibold tracking-tight">{d.title}</h1>
      <p className="mt-2 text-sm text-muted">Mise à jour : {d.updated}</p>
      <p className="mt-4 rounded-md border border-warning/40 bg-warning/10 p-3 text-sm">
        Version de travail, en cours de validation juridique.
      </p>
      <div className="mt-8 space-y-8">
        {d.sections.map((s) => (
          <section key={s.h} className="space-y-2">
            <h2 className="text-lg font-semibold">{s.h}</h2>
            {s.p.map((p) => (
              <p key={p} className="leading-relaxed text-muted">
                {p}
              </p>
            ))}
          </section>
        ))}
      </div>
      <nav
        aria-label="Autres documents"
        className="mt-12 flex flex-wrap gap-4 border-t border-border pt-6 text-sm"
      >
        {Object.entries(LEGAL).map(([k, v]) => (
          <Link key={k} href={`/legal/${k}`} className="text-primary-light hover:underline">
            {v.title}
          </Link>
        ))}
      </nav>
    </main>
  );
}
