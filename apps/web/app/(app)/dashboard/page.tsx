import type { Metadata } from 'next';
import {
  ArrowRight,
  Check,
  ClipboardCheck,
  FileQuestion,
  Scale,
  Share2,
  Heart,
  MessageCircleQuestion,
  ScanSearch,
} from 'lucide-react';
import { LinkButton } from '@/components/ui/button';
import { Card, EmptyState, PageHeader, Table } from '@/components/ui/display';
import {
  caseCompleteness,
  caseTitle,
  COMPLETENESS_LABEL,
  formatKm,
  formatPrice,
} from '@checkcar/domain';
import { listCases } from '@checkcar/api-client';
import Link from 'next/link';
import { getServerSupabase, getSessionUser } from '@/lib/supabase/server';

export const metadata: Metadata = { title: 'Vue d’ensemble' };

export default async function DashboardPage() {
  const [user, sb] = await Promise.all([getSessionUser(), getServerSupabase()]);
  const cases = sb ? await listCases(sb, { status: 'open' }).catch(() => []) : [];
  // Progression réelle du premier parcours (comptages sous RLS : uniquement les données de l'utilisateur)
  const head = { count: 'exact' as const, head: true };
  const [analyses = 0, visits = 0, shares = 0] = sb
    ? await Promise.all([
        sb.from('analysis_runs').select('id', head).eq('status', 'done'),
        sb.from('visits').select('id', head),
        sb.from('share_links').select('id', head),
      ]).then(
        (r) => r.map((x) => x.count ?? 0),
        () => [0, 0, 0],
      )
    : [0, 0, 0];
  const first = cases[0] ? `/vehicles/${cases[0].id}` : '/analyze';
  const stats = [
    { label: 'Dossiers en cours', icon: ScanSearch, value: cases.length, href: '/vehicles' },
    {
      label: 'Favoris',
      icon: Heart,
      value: cases.filter((c) => c.saved).length,
      href: '/vehicles?fav=1',
    },
    {
      label: 'Visites prévues',
      icon: ClipboardCheck,
      value: cases.filter((c) => c.tracking_status === 'visit_planned').length,
      href: '/vehicles?track=visit_planned',
    },
  ];
  const steps = [
    {
      n: 1,
      icon: ScanSearch,
      title: 'Ajoutez l’annonce',
      text: 'Collez le lien ou des captures : les infos visibles sont lues pour vous.',
      href: '/analyze',
      done: cases.length > 0,
    },
    {
      n: 2,
      icon: FileQuestion,
      title: 'Analysez',
      text: 'Cohérence, points de vigilance sourcés, questions à poser au vendeur.',
      href: first,
      done: analyses > 0,
    },
    {
      n: 3,
      icon: ClipboardCheck,
      title: 'Visitez',
      text: 'Checklist pas à pas sur mobile, photos et notes sauvegardées.',
      href: first,
      done: visits > 0,
    },
    {
      n: 4,
      icon: Scale,
      title: 'Comparez et partagez',
      text: 'Comparez vos options, envoyez un rapport à un proche.',
      href: cases.length > 1 ? '/compare' : first,
      done: shares > 0,
    },
  ];
  const doneCount = steps.filter((x) => x.done).length;
  const next = steps.find((x) => !x.done);
  return (
    <>
      <PageHeader
        title={`Bonjour${user?.displayName ? `, ${user.displayName}` : ''}`}
        description="Votre prochain achat commence ici."
        actions={
          <>
            <LinkButton href="/analyze">+ Analyser une voiture</LinkButton>
            <LinkButton href="/compare" variant="dark">
              <Scale className="size-4" aria-hidden /> Comparer
            </LinkButton>
          </>
        }
      />

      <Link
        href="/analyze"
        className="lift group mb-8 flex flex-col items-center gap-3 rounded-2xl border border-primary/30 bg-gradient-to-br from-primary/15 via-surface to-surface px-6 py-10 text-center"
      >
        <span className="grid size-14 place-items-center rounded-full bg-primary/20 text-primary-light">
          <ScanSearch className="size-7" aria-hidden />
        </span>
        <span className="text-shimmer text-xl font-semibold sm:text-2xl">
          Analyser une nouvelle voiture
        </span>
        <span className="max-w-md text-sm text-muted">
          Lien Leboncoin, La Centrale ou captures d’écran : on s’occupe de remplir le dossier.
        </span>
        <span className="inline-flex items-center gap-1 text-sm font-medium text-primary-light">
          Commencer{' '}
          <ArrowRight
            className="size-4 transition-transform group-hover:translate-x-1"
            aria-hidden
          />
        </span>
      </Link>

      <div className="grid gap-4 sm:grid-cols-3">
        {stats.map((s) => (
          <Link key={s.label} href={s.href} className="block rounded-lg focus-visible:outline-2">
            <Card className="lift flex items-center gap-4">
              <div className="rounded-lg bg-primary/15 p-3 text-primary">
                <s.icon className="size-5" aria-hidden />
              </div>
              <div>
                <p className="text-sm text-muted">{s.label}</p>
                <p className="text-2xl font-semibold tabular-nums">{s.value}</p>
              </div>
            </Card>
          </Link>
        ))}
      </div>

      <div className="mb-4 mt-12 flex flex-wrap items-end justify-between gap-2">
        <h2 className="text-lg font-semibold">
          {doneCount === steps.length ? 'Parcours terminé' : 'Vos premiers pas'}
        </h2>
        <p className="text-sm text-muted">
          {doneCount}/{steps.length} étapes
          {next ? ` · prochaine : ${next.title.toLowerCase()}` : ' · bravo, vous maîtrisez Veyro'}
        </p>
      </div>
      <div
        className="mb-4 h-1.5 overflow-hidden rounded-full bg-surface"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={steps.length}
        aria-valuenow={doneCount}
        aria-label="Progression du premier parcours"
      >
        <div
          className="h-full rounded-full bg-action transition-all"
          style={{ width: `${(doneCount / steps.length) * 100}%` }}
        />
      </div>
      <ol className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {steps.map((st) => (
          <li key={st.n}>
            <Link href={st.href} className="block h-full rounded-lg focus-visible:outline-2">
              <Card
                className={`lift h-full space-y-2 ${st === next ? 'border-primary/60 ring-1 ring-primary/40' : st.done ? 'opacity-70' : ''}`}
              >
                <span className="flex items-center gap-2">
                  <span
                    className={`grid size-7 place-items-center rounded-full text-xs font-bold ${st.done ? 'bg-success text-black' : 'bg-action text-on-action'}`}
                  >
                    {st.done ? <Check className="size-4" aria-label="Fait" /> : st.n}
                  </span>
                  <st.icon className="size-5 text-primary-light" aria-hidden />
                </span>
                <p className="font-medium">{st.title}</p>
                <p className="text-sm text-muted">{st.text}</p>
              </Card>
            </Link>
          </li>
        ))}
      </ol>

      <h2 className="mb-4 mt-12 text-lg font-semibold">Vos derniers dossiers</h2>
      <Table
        caption="Derniers dossiers"
        head={['Véhicule', 'Prix', 'Kilométrage', 'Complétude', 'Mis à jour']}
        rows={cases.slice(0, 5).map((c) => [
          <Link
            key="t"
            href={`/vehicles/${c.id}`}
            className="font-medium text-primary-light hover:underline"
          >
            {caseTitle(c)}
          </Link>,
          formatPrice(c.price_eur),
          formatKm(c.mileage_km),
          `${COMPLETENESS_LABEL[caseCompleteness(c, c.photoCount).level]} (${caseCompleteness(c, c.photoCount).percent} %)`,
          new Date(c.updated_at).toLocaleDateString('fr-FR'),
        ])}
        empty={
          <EmptyState
            icon={ScanSearch}
            title="Aucun dossier pour l’instant"
            description="Collez le lien d’une annonce ou saisissez les informations d’un véhicule."
            action={<LinkButton href="/analyze">Analyser une voiture</LinkButton>}
          />
        }
      />

      <h2 className="mb-4 mt-12 flex items-center gap-2 text-lg font-semibold">
        <Share2 className="size-5 text-primary-light" aria-hidden /> Conseils pour votre prochain
        achat
      </h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <FileQuestion className="mb-2 size-5 text-primary" aria-hidden />
          <p className="font-medium">Documents à demander</p>
          <p className="mt-1 text-sm text-muted">
            Contrôle technique, factures d’entretien, et rapport HistoVec que le vendeur peut vous
            partager.
          </p>
        </Card>
        <Card>
          <MessageCircleQuestion className="mb-2 size-5 text-primary" aria-hidden />
          <p className="font-medium">Questions à poser</p>
          <p className="mt-1 text-sm text-muted">
            Historique d’entretien, nombre de propriétaires, raison de la vente, dernières
            interventions.
          </p>
        </Card>
      </div>
    </>
  );
}
