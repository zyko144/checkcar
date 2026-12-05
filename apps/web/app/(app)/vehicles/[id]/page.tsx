import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  ArrowLeft,
  Calendar,
  ClipboardCheck,
  ExternalLink,
  FileDown,
  FileText,
  Fuel,
  Gauge,
  Info,
  Settings2,
  Share2,
  Sparkles,
  Zap,
  type LucideIcon,
  ArrowRight,
  FileClock,
} from 'lucide-react';
import { SectionNav } from '@/components/cases/section-nav';
import {
  getCase,
  knowledgeForCase,
  latestAnalysis,
  getHistovec,
  latestVisit,
  listDocuments,
  listShareLinks,
  signedPhotoUrls,
} from '@checkcar/api-client';
import { ShareManager } from '@/components/share/share-manager';
import { FavoriteNote } from '@/components/cases/favorite-note';
import { SimilarListings } from '@/components/cases/similar-listings';
import { PhotoInspectionPanel } from '@/components/analysis/photo-inspection';
import { listCases } from '@checkcar/api-client';
import { DocumentManager } from '@/components/documents/document-manager';
import { VisitRunner } from '@/components/visit/visit-runner';
import { AnalysisPanel } from '@/components/analysis/analysis-panel';
import {
  canOrg,
  caseCompleteness,
  caseTitle,
  formatKm,
  formatPrice,
  FUEL_LABEL,
  GEARBOX_LABEL,
} from '@checkcar/domain';
import { CaseEditor } from '@/components/cases/case-editor';
import { PhotoManager } from '@/components/cases/photo-manager';
import { WatchPoints } from '@/components/knowledge/bits';
import { Badge } from '@/components/ui/display';
import { buttonClass } from '@/components/ui/button';
import { getOrgContext, getServerSupabase, getSessionUser } from '@/lib/supabase/server';

export const metadata: Metadata = { title: 'Dossier véhicule' };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const TONE = {
  primary: { box: 'bg-primary/15 text-primary-light ring-primary/30', bar: 'from-primary' },
  success: { box: 'bg-success/15 text-success ring-success/30', bar: 'from-success' },
  warning: { box: 'bg-warning/15 text-warning ring-warning/30', bar: 'from-warning' },
  info: {
    box: 'bg-primary-light/15 text-primary-light ring-primary-light/30',
    bar: 'from-primary-light',
  },
} as const;

function Group({
  id,
  title,
  hint,
  icon: Icon,
  tone,
  children,
}: {
  id: string;
  title: string;
  hint?: string;
  icon: LucideIcon;
  tone: keyof typeof TONE;
  children: React.ReactNode;
}) {
  return (
    <section id={id} aria-labelledby={`${id}-t`} className="reveal scroll-mt-24 space-y-5">
      <div className="flex items-center gap-4">
        <span
          className={`grid size-12 shrink-0 place-items-center rounded-2xl ring-1 ${TONE[tone].box}`}
        >
          <Icon className="size-6" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <h2 id={`${id}-t`} className="text-2xl font-semibold tracking-tight sm:text-3xl">
            {title}
          </h2>
          {hint && <p className="mt-0.5 text-sm text-muted">{hint}</p>}
          <div
            className={`mt-3 h-0.5 w-full rounded-full bg-gradient-to-r ${TONE[tone].bar} to-transparent`}
          />
        </div>
      </div>
      {children}
    </section>
  );
}

function Fact({
  icon: Icon,
  label,
  value,
}: {
  icon: LucideIcon;
  label: string;
  value: string | null;
}) {
  return (
    <div className="lift rounded-xl border border-border bg-surface p-3">
      <p className="flex items-center gap-1.5 text-xs text-muted">
        <Icon className="size-3.5 text-primary-light" aria-hidden /> {label}
      </p>
      <p className={`mt-1 text-lg font-semibold tabular-nums ${value ? '' : 'italic text-muted'}`}>
        {value ?? 'Inconnu'}
      </p>
    </div>
  );
}

export default async function CasePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const [sb, user] = await Promise.all([getServerSupabase(), getSessionUser()]);
  if (!sb || !user) notFound();
  // Tout en parallèle (la RLS protège chaque requête) : une seule attente réseau au lieu de trois.
  const [detail, documents, visit, links, ctx, watch, last, histovec] = await Promise.all([
    getCase(sb, id),
    listDocuments(sb, id).catch(() => []),
    latestVisit(sb, id).catch(() => null),
    listShareLinks(sb, id).catch(() => []), // vide si l'utilisateur ne peut pas modifier (RLS)
    getOrgContext(user.id),
    knowledgeForCase(sb, id).catch(() => []),
    latestAnalysis(sb, id).catch(() => null),
    getHistovec(sb, id).catch(() => null),
  ]);
  if (!detail) notFound(); // inexistant ou non autorisé : même réponse, rien n'est révélé
  const c = detail.case;
  // Vos autres dossiers du même modèle avec un prix : annonces comparables pour le plan de négociation
  const peers =
    c.make && c.model
      ? (await listCases(sb, { search: `${c.make} ${c.model}`, limit: 30 }).catch(() => []))
          .filter(
            (x) =>
              x.id !== c.id &&
              x.price_eur != null &&
              x.make?.toLowerCase() === c.make!.toLowerCase() &&
              x.model?.toLowerCase() === c.model!.toLowerCase(),
          )
          .map((x) => ({ id: x.id, title: caseTitle(x), price: x.price_eur! }))
      : [];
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
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          <Fact icon={Calendar} label="Année" value={c.year ? String(c.year) : null} />
          <Fact
            icon={Gauge}
            label="Kilométrage"
            value={c.mileage_km != null ? formatKm(c.mileage_km) : null}
          />
          <Fact icon={Fuel} label="Carburant" value={c.fuel ? FUEL_LABEL[c.fuel] : null} />
          <Fact
            icon={Settings2}
            label="Boîte"
            value={c.gearbox ? GEARBOX_LABEL[c.gearbox] : null}
          />
          <Fact icon={Zap} label="Puissance" value={c.power_hp ? `${c.power_hp} ch` : null} />
          <Fact
            icon={Info}
            label="Dossier complet"
            value={`${caseCompleteness(c, detail.photos.length).percent} %`}
          />
        </div>
        <p className="text-xs text-muted">
          Les informations ci-dessous sont à confirmer avant toute décision. Veyro n’est pas une
          expertise mécanique.
        </p>
      </div>

      <SectionNav />

      <div className="space-y-14">
        <Group
          id="analyse"
          icon={Sparkles}
          tone="primary"
          title="Analyse"
          hint="Cohérence, négociation, vigilance."
        >
          <AnalysisPanel
            caseId={c.id}
            last={last}
            canWrite={detail.canWrite}
            asking={c.price_eur ?? null}
            peers={peers}
          />
          {detail.canWrite && (
            <PhotoInspectionPanel caseId={c.id} photos={detail.photos} urls={urls} />
          )}
          {last?.status !== 'succeeded' && <WatchPoints items={watch} engineKnown={!!c.engine} />}
          <SimilarListings values={c} />
        </Group>
        <Group
          id="infos"
          icon={Info}
          tone="info"
          title="Informations du véhicule"
          hint="Avec la provenance de chaque valeur."
        >
          <CaseEditor detail={detail} canDelete={canDelete} />
        </Group>
        <Link
          href={`/histovec/${c.id}`}
          className="lift flex items-center gap-3 rounded-2xl border border-primary/30 bg-gradient-to-r from-primary/10 to-surface p-4"
        >
          <FileClock className="size-6 shrink-0 text-primary-light" aria-hidden />
          <span className="min-w-0 flex-1">
            <span className="text-shimmer block font-semibold">Rapport HistoVec</span>
            <span className="block text-sm text-muted">
              {histovec
                ? 'Comparé avec l’annonce : voir le résultat'
                : 'Comparez le rapport du vendeur avec l’annonce'}
            </span>
          </span>
          <ArrowRight className="size-4 shrink-0 text-muted" aria-hidden />
        </Link>
        <Group
          id="visite"
          icon={ClipboardCheck}
          tone="success"
          title="Visite"
          hint="Pas à pas, sur téléphone."
        >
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
          icon={FileText}
          tone="warning"
          title="Documents et photos"
          hint="Privés."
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
          <Group id="partage" icon={Share2} tone="primary" title="Notes et partage">
            {detail.saved && <FavoriteNote caseId={c.id} initial={detail.favoriteNote} />}
            {detail.canWrite && <ShareManager caseId={c.id} links={links} />}
          </Group>
        )}
      </div>
    </>
  );
}
