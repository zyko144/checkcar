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
      <div className="mb-8 flex flex-col gap-2">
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
        <div>
          <a href={`/api/v1/cases/${c.id}/report`} className={buttonClass('secondary', 'sm')}>
            <FileDown className="size-4" aria-hidden /> Télécharger le rapport PDF
          </a>
        </div>
        <p className="text-xs text-muted">
          Les informations ci-dessous sont à confirmer avant toute décision. CheckCar n’est pas une
          expertise mécanique.
        </p>
      </div>

      <div className="space-y-6">
        <AnalysisPanel caseId={c.id} last={last} canWrite={detail.canWrite} />
        <WatchPoints items={watch} engineKnown={!!c.engine} />
        <SimilarListings values={c} />
        <CaseEditor detail={detail} canDelete={canDelete} />
        <VisitRunner
          key={visit ? `${visit.id}-${visit.completed_at ?? ''}` : 'none'}
          caseId={c.id}
          visit={visit}
          photoUrls={urls}
          knowledge={watch.map((k) => ({ id: k.id, checks: k.checks }))}
          canWrite={detail.canWrite}
        />
        <DocumentManager caseId={c.id} documents={documents} canWrite={detail.canWrite} />
        <PhotoManager caseId={c.id} photos={detail.photos} urls={urls} canWrite={detail.canWrite} />
        {detail.saved && <FavoriteNote caseId={c.id} initial={detail.favoriteNote} />}
        {detail.canWrite && <ShareManager caseId={c.id} links={links} />}
      </div>
    </>
  );
}
