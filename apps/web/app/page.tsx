import Link from 'next/link';
import { paymentsEnabled } from '@/lib/beta';
import { Activity, BookOpen, Crown, FileStack, Scale, ShieldCheck, Users } from 'lucide-react';
import { LinkButton } from '@/components/ui/button';
import { Card } from '@/components/ui/display';
import { CarArt, Logo } from '@/components/logo';
import { getSessionUser } from '@/lib/supabase/server';

const tiles = [
  {
    icon: Activity,
    title: 'Analyser une annonce',
    text: 'Faits fournis, incohérences possibles et informations manquantes, séparés clairement.',
  },
  {
    icon: ShieldCheck,
    title: 'Checklist de visite',
    text: 'Sur votre téléphone, point par point, avec photos et notes — même hors ligne.',
  },
  {
    icon: Scale,
    title: 'Comparer des véhicules',
    text: 'De 2 à 4 voitures côte à côte, sans masquer ce qui est inconnu.',
  },
  {
    icon: BookOpen,
    title: 'Guides sourcés',
    text: 'Contrôle technique, gage, vices cachés, garanties : les règles à connaître, sources officielles à l’appui.',
  },
];

const steps = [
  'Annonce',
  'Informations vérifiables',
  'Points de vigilance',
  'Visite',
  'Documents',
  'Comparaison',
  'Décision',
];

const FAQ: [string, string][] = [
  [
    'Veyro est-il gratuit ?',
    'Oui, entièrement pendant la bêta, sans carte bancaire. Des offres payantes ouvriront plus tard ; vous pouvez demander à être prévenu depuis la page Tarifs.',
  ],
  [
    'Avec quelles annonces ça marche ?',
    'Toutes : collez le lien, le texte de l’annonce ou des captures d’écran. Les informations visibles sont lues pour pré-remplir le dossier, et vous confirmez chaque champ.',
  ],
  [
    'Que fait l’intelligence artificielle ?',
    'Elle lit les captures, repère des incohérences possibles et rédige des questions à poser. Elle ne décide rien et ne certifie rien : chaque résultat est présenté comme un indice, avec sa provenance.',
  ],
  [
    'Veyro remplace-t-il un mécanicien ?',
    'Non. Veyro vous aide à préparer l’achat et la visite. En cas de doute sur un point important, faites examiner la voiture par un professionnel.',
  ],
  [
    'Que deviennent mes données ?',
    'Elles servent uniquement à vos dossiers. Vous pouvez les télécharger ou supprimer votre compte à tout moment depuis les Paramètres. Les détails sont dans la politique de confidentialité.',
  ],
  [
    'Et pour les professionnels ?',
    'L’espace Pro permet de gérer un parc, une équipe et de partager des rapports avec vos clients. Les comptes pro sont vérifiés (SIRET et Kbis).',
  ],
];

export default async function Landing() {
  const user = await getSessionUser();
  return (
    <div className="relative overflow-hidden">
      <div
        aria-hidden
        className="pointer-events-none absolute -top-52 right-[-20%] h-[640px] w-[900px] rotate-12 bg-gradient-to-l from-primary/25 to-transparent blur-3xl"
      />

      <header className="relative mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
        <span className="flex items-center gap-2">
          <Logo className="text-xl" />
          {!paymentsEnabled() && (
            <span className="hidden rounded-full bg-primary/15 px-2.5 py-0.5 text-xs font-medium text-primary-light sm:inline-flex">
              Bêta gratuite
            </span>
          )}
        </span>
        <nav className="flex items-center gap-2">
          <Link href="/guides" className="hidden px-3 text-sm text-muted hover:text-text sm:inline">
            Guides
          </Link>
          <Link
            href="/pricing"
            className="hidden px-3 text-sm text-muted hover:text-text sm:inline"
          >
            Tarifs
          </Link>
          {user ? (
            <LinkButton href="/dashboard" size="sm">
              Mon espace
            </LinkButton>
          ) : (
            <>
              <LinkButton href="/login" variant="tertiary">
                Se connecter
              </LinkButton>
              <LinkButton href="/signup" size="sm">
                Créer un compte
              </LinkButton>
            </>
          )}
        </nav>
      </header>

      <main id="main" className="relative mx-auto max-w-6xl px-4">
        <section className="grid items-center gap-10 py-16 lg:grid-cols-2 lg:py-24">
          <div className="animate-in">
            <h1 className="text-4xl font-bold leading-[1.08] tracking-tight sm:text-6xl">
              Achetez votre voiture <span className="text-primary">en connaissance de cause</span>
            </h1>
            <p className="mt-5 max-w-lg text-lg text-muted">
              Analysez, vérifiez, comparez. Comprenez ce que vous achetez, sachez quoi vérifier et
              gardez toutes les informations au même endroit.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <LinkButton href={user ? '/analyze' : '/signup'} size="lg">
                {user ? 'Analyser une voiture' : 'Commencer gratuitement'}
              </LinkButton>
              <LinkButton href="/guides" variant="secondary" size="lg">
                Lire les guides
              </LinkButton>
            </div>
            <p className="mt-3 text-sm text-muted">
              {paymentsEnabled() ? 'Offre gratuite disponible' : 'Gratuit pendant la bêta'} · sans
              carte bancaire · web et mobile
            </p>
          </div>
          <CarArt className="mx-auto w-full max-w-xl drop-shadow-[0_30px_60px_rgba(47,128,255,0.25)]" />
        </section>

        <section aria-labelledby="features" className="pb-16">
          <h2 id="features" className="sr-only">
            Fonctionnalités
          </h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {tiles.map((t) => (
              <Card key={t.title} className="transition-colors hover:border-primary/50">
                <t.icon className="mb-4 size-7 text-primary" aria-hidden />
                <h3 className="font-semibold">{t.title}</h3>
                <p className="mt-1 text-sm text-muted">{t.text}</p>
              </Card>
            ))}
          </div>
        </section>

        <section className="pb-16">
          <h2 className="text-2xl font-semibold">Un accompagnement de bout en bout</h2>
          <ol className="mt-6 flex flex-wrap gap-2">
            {steps.map((s, i) => (
              <li
                key={s}
                className="flex items-center gap-2 rounded-full border border-border bg-surface px-4 py-2 text-sm"
              >
                <span className="font-mono text-xs text-primary">
                  {String(i + 1).padStart(2, '0')}
                </span>
                {s}
              </li>
            ))}
          </ol>
        </section>

        <section className="grid gap-4 pb-20 md:grid-cols-2">
          <Card className="flex items-start gap-4 bg-gradient-to-br from-surface to-bg-elevated">
            <Crown className="size-8 shrink-0 text-warning" aria-hidden />
            <div>
              <h2 className="font-semibold text-warning">
                {paymentsEnabled() ? 'Passez Premium' : 'Premium arrive bientôt'}
              </h2>
              <p className="mt-1 text-sm text-muted">
                Plus d’analyses, rapports PDF, comparateur avancé et historique.
                {!paymentsEnabled() && ' Pendant la bêta, tout est gratuit.'}
              </p>
              <Link
                href="/pricing"
                className="mt-2 inline-block text-sm text-primary-light hover:underline"
              >
                Voir les offres →
              </Link>
            </div>
          </Card>
          <Card className="flex items-start gap-4">
            <Users className="size-8 shrink-0 text-primary" aria-hidden />
            <div>
              <h2 className="font-semibold">Veyro Pro</h2>
              <p className="mt-1 text-sm text-muted">
                Parc, équipe, dossiers standardisés et rapports partagés avec vos clients.
              </p>
              <Link
                href="/pro"
                className="mt-2 inline-block text-sm text-primary-light hover:underline"
              >
                Découvrir l’espace pro →
              </Link>
            </div>
          </Card>
        </section>

        <section aria-labelledby="honesty" className="pb-16">
          <h2 id="honesty" className="text-2xl font-semibold">
            Ce que Veyro ne fait pas, et le dit
          </h2>
          <ul className="mt-6 grid gap-3 sm:grid-cols-2">
            {[
              'Il ne certifie pas l’état mécanique : seul un professionnel qui examine la voiture peut le faire.',
              'Il n’invente rien : une information inconnue reste affichée comme inconnue, jamais comme rassurante.',
              'Il ne consulte ni le fichier des immatriculations ni HistoVec : c’est au vendeur de vous partager son rapport.',
              'Il n’aspire pas les sites d’annonces : vous collez le lien, le texte ou des captures, rien de plus.',
            ].map((t) => (
              <li
                key={t}
                className="flex gap-3 rounded-2xl border border-white/5 bg-surface/70 p-4 text-sm text-muted"
              >
                <ShieldCheck className="mt-0.5 size-5 shrink-0 text-primary-light" aria-hidden />
                {t}
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="faq" className="pb-20">
          <h2 id="faq" className="text-2xl font-semibold">
            Questions fréquentes
          </h2>
          <div className="mt-6 divide-y divide-white/5 rounded-2xl border border-white/5 bg-surface/70">
            {FAQ.map(([q, a]) => (
              <details key={q} className="group p-5">
                <summary className="cursor-pointer list-none font-medium marker:hidden">
                  <span className="flex items-center justify-between gap-4">
                    {q}
                    <span
                      aria-hidden
                      className="text-primary-light transition-transform group-open:rotate-45"
                    >
                      +
                    </span>
                  </span>
                </summary>
                <p className="mt-3 text-sm leading-relaxed text-muted">{a}</p>
              </details>
            ))}
          </div>
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{
              __html: JSON.stringify({
                '@context': 'https://schema.org',
                '@type': 'FAQPage',
                mainEntity: FAQ.map(([q, a]) => ({
                  '@type': 'Question',
                  name: q,
                  acceptedAnswer: { '@type': 'Answer', text: a },
                })),
              }),
            }}
          />
        </section>
      </main>

      <footer className="border-t border-border">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-8 text-xs text-muted md:flex-row md:justify-between">
          <p className="flex max-w-2xl items-start gap-2">
            <FileStack className="size-4 shrink-0" aria-hidden />
            Veyro fournit une aide à la décision. Les annonces et documents restent sous la
            responsabilité de leurs émetteurs, l’analyse IA peut se tromper, et une inspection
            mécanique indépendante est recommandée en cas de doute. Veyro ne consulte pas le SIV ni
            HistoVec.
          </p>
          <nav aria-label="Informations légales" className="flex flex-wrap gap-x-4 gap-y-1">
            <Link href="/legal/mentions-legales" className="hover:text-text">
              Mentions légales
            </Link>
            <Link href="/legal/confidentialite" className="hover:text-text">
              Confidentialité
            </Link>
            <Link href="/legal/cgu" className="hover:text-text">
              CGU
            </Link>
            <Link href="/legal/cgv" className="hover:text-text">
              CGV
            </Link>
            <span>© {new Date().getFullYear()} Veyro</span>
          </nav>
        </div>
      </footer>
    </div>
  );
}
