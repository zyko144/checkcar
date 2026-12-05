import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, ExternalLink, FileDown } from 'lucide-react';
import {
  getCase,
  knowledgeForCase,
  latestAnalysis,
  latestVisit,
  listDocuments,
  listShareLinks,
  signedPhotoUrls,
} from '@checkcar/api-client';
import { ShareManager } from '@/components/share/share-manager';
import { FavoriteNote } from '@/components/cases/favorite-note';
import { SimilarListings } from '@/components/cases/similar-listings';
import { PhotoInspectionPanel } from '@/components/analysis/photo-inspection';
import { DocumentManager } from '@/components/documents/document-manager';
import { VisitRunner } from '@/components/visit/visit-runner';
import { AnalysisPanel } from '@/components/analysis/analysis-panel';
import { canOrg, caseTitle, formatKm, formatPrice } from '@checkcar/domain';
import { CaseEditor } from '@/components/cases/case-editor';
import { PhotoManager } from '@/components/cases/photo-manager';
import { WatchPoints } from '@/components/knowledge/bits';
import { Badge } from '@/components/ui/display';
import { buttonClass } from '@/components/ui/button';
import { getOrgContext, getServerSupabase, getSessionUser } from '@/lib/supabase/server';

export const metadata: Metadata = { title: 'Dossier véhicule' };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const SECTIONS = [
  ['analyse', 'Analyse'],
  ['infos', 'Informations'],
  ['visite', 'Visite'],
  ['documents', 'Documents'],
  ['partage', 'Partage'],
] as const;

function Group({
  id,
  title,
  hint,
  children,
}: {
  id: string;
  title: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <section id={id} aria-labelledby={`${id}-t`} className="scroll-mt-20 space-y-5">
      <div>
        <h2 id={`${id}-t`} className="text-xl font-semibold tracking-tight">
          {title}
        </h2>
        {hint && <p className="mt-1 text-sm text-muted">{hint}</p>}
      </div>
      {children}
    </section>
  );
}

export default async function CasePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const [sb, user] = await Promise.all([getServerSupabase(), getSessionUser()]);
  if (!sb || !user) notFound();
  // Tout en parallèle (la RLS protège chaque requête) : une seule attente réseau au lieu de trois.
  const [detail, documents, visit, links, ctx, watch, last] = await Promise.all([
    getCase(sb, id),
    listDocuments(sb, id).catch(() => []),
    latestVisit(sb, id).catch(() => null),
    listShareLinks(sb, id).catch(() => []), // vide si l'utilisateur ne peut pas modifier (RLS)
    getOrgContext(user.id),
    knowledgeForCase(sb, id).catch(() => []),
    latestAnalysis(sb, id).catch(() => null),
  ]);
  if (!detail) notFound(); // inexistant ou non autorisé : même réponse, rien n'est révélé
  const c = detail.case;
  const urls = await signedPhotoUrls(sb, [
    ...detail.photos.map((p) => p.storage_path),
    ...(visit?.visit_items.flatMap((i) => (i.photo_path ? [i.photo_path] : [])) ?? []),
  ]);
  const role = c.organization_id
    ? ctx.orgs.find((o) => o.id === c.organization_id)?.role
    : undefined;
  const canDelete = c.owner_id === user.id || (!!role && canOrg(role, 'case.delete'));

  return (
    <>
      <Link
        href="/vehicles"
        className="mb-4 inline-flex items-center gap-1 text-sm text-muted hover:text-text"
      >
        <ArrowLeft className="size-4" aria-hidden /> Mes véhicules
      </Link>
      <div className="animate-in mb-6 flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{caseTitle(c)}</h1>
          {c.status === 'draft' && <Badge tone="neutral">Brouillon</Badge>}
          {role && (
            <Badge tone="info">{ctx.orgs.find((o) => o.id === c.organization_id)?.name}</Badge>
          )}
        </div>
        <p className="text-muted">
          <span className="text-lg font-semibold text-text tabular-nums">
            {formatPrice(c.price_eur)}
          </span>{' '}
          · {formatKm(c.mileage_km)} · ajouté le{' '}
          {new Date(c.created_at).toLocaleDateString('fr-FR')}
          {c.source_url && (
            <>
              {' · '}
              <a
                href={c.source_url}
                target="_blank"
                rel="noopener noreferrer nofollow"
                className="inline-flex items-center gap-1 text-primary-light hover:underline"
              >
                Voir l’annonce <ExternalLink className="size-3.5" aria-hidden />
              </a>
            </>
          )}
        </p>
        <div className="mt-2 flex flex-wrap gap-2">
          <a href={`/api/v1/cases/${c.id}/report`} className={buttonClass('dark')}>
            <FileDown className="size-4" aria-hidden /> Rapport PDF
          </a>
          {detail.canWrite && (
            <a href="#partage" className={buttonClass('secondary')}>
              Partager
            </a>
          )}
          <a href="#visite" className={buttonClass('secondary')}>
            Faire la visite
          </a>
        </div>
        <p className="text-xs text-muted">
          Les informations ci-dessous sont à confirmer avant toute décision. CheckCar n’est pas une
          expertise mécanique.
        </p>
      </div>

      <nav
        aria-label="Sections du dossier"
        className="sticky top-0 z-10 -mx-4 mb-8 flex gap-1 overflow-x-auto border-b border-border bg-bg/85 px-4 py-2 backdrop-blur lg:-mx-8 lg:px-8"
      >
        {SECTIONS.map(([id, label]) => (
          <a
            key={id}
            href={`#${id}`}
            className="whitespace-nowrap rounded-full px-3 py-1.5 text-sm text-muted hover:bg-surface hover:text-text"
          >
            {label}
          </a>
        ))}
      </nav>

      <div className="space-y-14">
        <Group
          id="analyse"
          title="Analyse"
          hint="Ce que disent les informations fournies et les fiches sourcées."
        >
          <AnalysisPanel caseId={c.id} last={last} canWrite={detail.canWrite} />
          {detail.canWrite && (
            <PhotoInspectionPanel caseId={c.id} photos={detail.photos} urls={urls} />
          )}
          <WatchPoints items={watch} engineKnown={!!c.engine} />
          <SimilarListings values={c} />
        </Group>
        <Group
          id="infos"
          title="Informations du véhicule"
          hint="Chaque valeur indique sa provenance."
        >
          <CaseEditor detail={detail} canDelete={canDelete} />
        </Group>
        <Group id="visite" title="Visite" hint="Checklist pas à pas, pensée pour le téléphone.">
          <VisitRunner
            key={visit ? `${visit.id}-${visit.completed_at ?? ''}` : 'none'}
            caseId={c.id}
            visit={visit}
            photoUrls={urls}
            knowledge={watch.map((k) => ({ id: k.id, checks: k.checks }))}
            canWrite={detail.canWrite}
          />
        </Group>
        <Group
          id="documents"
          title="Documents et photos"
          hint="Privés, visibles uniquement par les personnes ayant accès au dossier."
        >
          <DocumentManager caseId={c.id} documents={documents} canWrite={detail.canWrite} />
          <PhotoManager
            caseId={c.id}
            photos={detail.photos}
            urls={urls}
            canWrite={detail.canWrite}
          />
        </Group>
        {(detail.saved || detail.canWrite) && (
          <Group id="partage" title="Notes et partage">
            {detail.saved && <FavoriteNote caseId={c.id} initial={detail.favoriteNote} />}
            {detail.canWrite && <ShareManager caseId={c.id} links={links} />}
          </Group>
        )}
      </div>
    </>
  );
}
