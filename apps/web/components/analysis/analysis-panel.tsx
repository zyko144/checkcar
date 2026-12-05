'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  Check,
  CircleHelp,
  ClipboardCheck,
  ExternalLink,
  FileQuestion,
  ListChecks,
  MessageCircleQuestion,
  ShieldAlert,
  Sparkles,
  X,
  type LucideIcon,
} from 'lucide-react';
import { requestAnalysis, type AnalysisRun } from '@checkcar/api-client';
import {
  CHECK_STATUS_LABEL,
  MATCH_LABEL,
  SEVERITY_LABEL,
  errorMessage,
  type AnalysisReport,
  type CheckStatus,
} from '@checkcar/domain';
import { cn } from '@/lib/cn';
import { Badge } from '../ui/display';
import { Button } from '../ui/button';
import { useToast } from '../ui/toast';
import { NegotiationCard } from './negotiation-plan';

const STATUS: Record<CheckStatus, { icon: LucideIcon; cls: string }> = {
  ok: { icon: Check, cls: 'bg-success/15 text-success' },
  to_verify: { icon: AlertTriangle, cls: 'bg-warning/15 text-warning' },
  inconsistent: { icon: X, cls: 'bg-danger/15 text-danger' },
  unknown: { icon: CircleHelp, cls: 'bg-surface-hover text-muted' },
};

/** Bloc de l'analyse : même habillage bleu partout, la couleur ne sert qu'aux statuts. */
function Block({
  icon: Icon,
  title,
  children,
  aside,
}: {
  icon: LucideIcon;
  title: string;
  children: React.ReactNode;
  aside?: React.ReactNode;
}) {
  return (
    <section className="space-y-4 rounded-2xl border border-white/5 bg-surface/70 p-5">
      <div className="flex items-center justify-between gap-3">
        <h3 className="flex items-center gap-3 text-lg font-semibold">
          <span className="grid size-9 place-items-center rounded-xl bg-primary/15 text-primary-light">
            <Icon className="size-[18px]" aria-hidden />
          </span>
          {title}
        </h3>
        {aside}
      </div>
      {children}
    </section>
  );
}

function Numbered({ items }: { items: string[] }) {
  return (
    <ol className="space-y-3 text-sm">
      {items.map((t, i) => (
        <li key={t} className="flex gap-3">
          <span className="grid size-6 shrink-0 place-items-center rounded-full bg-primary/15 text-xs font-semibold tabular-nums text-primary-light">
            {i + 1}
          </span>
          <span className="pt-0.5">{t}</span>
        </li>
      ))}
    </ol>
  );
}

export function AnalysisPanel({
  caseId,
  last,
  canWrite,
  asking,
  peers,
}: {
  caseId: string;
  last: AnalysisRun | null;
  canWrite: boolean;
  asking: number | null;
  peers: { id: string; title: string; price: number }[];
}) {
  const router = useRouter();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [fresh, setFresh] = useState<{ report: AnalysisReport; ai: boolean } | null>(null);
  const report = fresh?.report ?? (last?.status === 'succeeded' ? last.result : null);
  const ai = fresh ? fresh.ai : !!last?.model_provider;

  async function run() {
    setBusy(true);
    try {
      const r = await requestAnalysis(`/api/v1/cases/${caseId}/analyze`);
      setFresh({ report: r.report, ai: r.ai });
      router.refresh();
    } catch (e) {
      toast(errorMessage(e), 'danger');
    } finally {
      setBusy(false);
    }
  }

  const issues =
    report?.consistency_checks.filter(
      (c) => c.status === 'inconsistent' || c.status === 'to_verify',
    ).length ?? 0;

  return (
    <div className="space-y-6" aria-busy={busy || undefined}>
      <section className="relative overflow-hidden rounded-2xl border border-primary/20 bg-gradient-to-br from-primary/15 via-surface/80 to-surface/60 p-6">
        <div className="pointer-events-none absolute -right-16 -top-16 size-48 rounded-full bg-action/25 blur-3xl" />
        <div className="relative flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl space-y-3">
            <p className="text-xs uppercase tracking-wide text-primary-light">Analyse du dossier</p>
            {report ? (
              <>
                <p className="text-lg leading-relaxed">{report.summary}</p>
                <div className="flex flex-wrap gap-2">
                  <Badge
                    tone={
                      report.vehicle_match.status === 'confirmed'
                        ? 'success'
                        : report.vehicle_match.status === 'probable'
                          ? 'warning'
                          : 'unknown'
                    }
                  >
                    {MATCH_LABEL[report.vehicle_match.status]}
                  </Badge>
                  <Badge tone="neutral">Complet à {report.listing_completeness.percent} %</Badge>
                  {issues > 0 && <Badge tone="warning">{issues} point(s) à vérifier</Badge>}
                  {report.summary_origin === 'ai_inference' && (
                    <Badge tone="warning">Résumé IA</Badge>
                  )}
                </div>
              </>
            ) : (
              <p className="text-lg text-muted">
                Cohérence, points de vigilance, négociation, questions et checklist en un clic.
              </p>
            )}
            {!report && last?.status === 'failed' && (
              <p className="text-sm text-danger">La dernière analyse a échoué. Relancez-la.</p>
            )}
          </div>
          {canWrite && (
            <Button onClick={run} loading={busy} variant={report ? 'dark' : 'primary'} size="lg">
              <Sparkles className="size-4" aria-hidden />{' '}
              {report ? 'Relancer' : 'Analyser ce véhicule'}
            </Button>
          )}
        </div>
      </section>

      {report && (
        <>
          <NegotiationCard
            caseId={caseId}
            asking={asking}
            points={report.negotiation?.points ?? []}
            script={report.negotiation?.script}
            peers={peers}
          />

          <Block icon={ListChecks} title="Contrôles de cohérence">
            <ul className="divide-y divide-white/5">
              {report.consistency_checks.map((c) => {
                const st = STATUS[c.status];
                return (
                  <li key={c.id} className="flex gap-4 py-3.5 first:pt-0 last:pb-0">
                    <span
                      className={cn('grid size-8 shrink-0 place-items-center rounded-full', st.cls)}
                      title={CHECK_STATUS_LABEL[c.status]}
                    >
                      <st.icon className="size-4" aria-hidden />
                    </span>
                    <div className="min-w-0 space-y-1">
                      <p className="font-medium">
                        {c.label}
                        <span className="sr-only"> : {CHECK_STATUS_LABEL[c.status]}</span>
                        {c.origin === 'ai_inference' && (
                          <span className="ml-2 text-xs text-warning">IA</span>
                        )}
                      </p>
                      <p className="text-sm leading-relaxed text-muted">{c.explanation}</p>
                    </div>
                  </li>
                );
              })}
            </ul>
          </Block>

          <Block icon={ShieldAlert} title="Points de vigilance">
            {report.known_watch_points.length === 0 ? (
              <p className="text-sm text-muted">
                Aucune fiche publiée pour ce véhicule : information insuffisante, pas un gage de
                fiabilité.
              </p>
            ) : (
              <ul className="space-y-3">
                {report.known_watch_points.map((w) => (
                  <li key={w.knowledge_item_id} className="space-y-1 text-sm">
                    <div className="flex flex-wrap items-center gap-2">
                      <a
                        href={`/knowledge/${w.knowledge_item_id}`}
                        className="font-medium hover:underline"
                      >
                        {w.title}
                      </a>
                      <Badge
                        tone={
                          w.severity === 'high'
                            ? 'danger'
                            : w.severity === 'medium'
                              ? 'warning'
                              : 'neutral'
                        }
                      >
                        {SEVERITY_LABEL[w.severity]}
                      </Badge>
                      {w.applicability !== 'confirmed' && (
                        <Badge tone="unknown">Version à confirmer</Badge>
                      )}
                    </div>
                    <p className="text-xs text-muted">
                      {w.source_refs.map((s, i) => (
                        <span key={s.url}>
                          {i > 0 && ' · '}
                          <a
                            href={s.url}
                            target="_blank"
                            rel="noopener noreferrer nofollow"
                            className="inline-flex items-center gap-0.5 hover:underline"
                          >
                            {s.publisher} <ExternalLink className="size-3" aria-hidden />
                          </a>
                        </span>
                      ))}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </Block>

          <div className="grid gap-6 lg:grid-cols-2">
            <Block icon={MessageCircleQuestion} title="Questions au vendeur">
              <Numbered items={report.questions_for_seller.slice(0, 8)} />
            </Block>
            <Block icon={ClipboardCheck} title="À vérifier en visite">
              <Numbered items={report.visit_checklist.slice(0, 8)} />
            </Block>
          </div>

          {report.listing_completeness.missing_items.length > 0 && (
            <Block icon={FileQuestion} title="À demander ou compléter">
              <div className="flex flex-wrap gap-2">
                {report.listing_completeness.missing_items.map((m) => (
                  <span key={m} className="rounded-full bg-primary/10 px-3 py-1.5 text-sm">
                    {m}
                  </span>
                ))}
              </div>
            </Block>
          )}

          <details className="rounded-2xl border border-white/5 bg-surface/40 px-5 py-4 text-sm">
            <summary className="cursor-pointer text-muted hover:text-text">
              Limites et méthode
            </summary>
            <ul className="mt-3 list-disc space-y-1.5 pl-5 text-muted">
              {report.limitations.map((l) => (
                <li key={l}>{l}</li>
              ))}
            </ul>
            <p className="mt-3 text-xs text-muted">
              Moteur {report.engine_version}
              {ai ? ' · rédaction assistée par IA' : ''} · généré le{' '}
              {new Date(report.generated_at).toLocaleString('fr-FR')}. CheckCar ne certifie pas
              l’état mécanique.
            </p>
          </details>
        </>
      )}
    </div>
  );
}
