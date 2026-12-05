'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Check,
  ClipboardCheck,
  ExternalLink,
  FileQuestion,
  HandCoins,
  Info,
  ListChecks,
  MessageCircleQuestion,
  ShieldAlert,
  Sparkles,
  type LucideIcon,
} from 'lucide-react';
import { cn } from '@/lib/cn';
import { requestAnalysis, type AnalysisRun } from '@checkcar/api-client';
import {
  CASE_FIELD_LABEL,
  CHECK_STATUS_LABEL,
  MATCH_LABEL,
  SEVERITY_LABEL,
  errorMessage,
  type AnalysisReport,
  type CheckStatus,
} from '@checkcar/domain';
import { Badge, Card, type Tone } from '../ui/display';
import { Button } from '../ui/button';
import { useToast } from '../ui/toast';

const STATUS_TONE: Record<CheckStatus, Tone> = {
  ok: 'success',
  to_verify: 'warning',
  inconsistent: 'danger',
  unknown: 'unknown',
};

const STATUS_BORDER: Record<CheckStatus, string> = {
  ok: 'border-l-success',
  to_verify: 'border-l-warning',
  inconsistent: 'border-l-danger',
  unknown: 'border-l-border',
};
const BLOCK_TONE = {
  primary: 'text-primary-light bg-primary/15',
  info: 'text-primary-light bg-primary-light/15',
  success: 'text-success bg-success/15',
  warning: 'text-warning bg-warning/15',
  danger: 'text-danger bg-danger/15',
  muted: 'text-muted bg-surface-hover',
} as const;

function Block({
  tone,
  icon: Icon,
  title,
  children,
}: {
  tone: keyof typeof BLOCK_TONE;
  icon: LucideIcon;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="space-y-3 rounded-xl border border-border bg-bg-elevated/50 p-4">
      <h3 className="flex items-center gap-2.5 font-semibold">
        <span className={cn('grid size-8 place-items-center rounded-lg', BLOCK_TONE[tone])}>
          <Icon className="size-4" aria-hidden />
        </span>
        {title}
      </h3>
      {children}
    </section>
  );
}

function Numbered({ items }: { items: string[] }) {
  return (
    <ol className="space-y-1.5 text-sm">
      {items.map((t, i) => (
        <li key={t} className="flex gap-2.5">
          <span className="grid size-5 shrink-0 place-items-center rounded-full bg-surface-hover text-xs tabular-nums text-muted">
            {i + 1}
          </span>
          <span>{t}</span>
        </li>
      ))}
    </ol>
  );
}

export function AnalysisPanel({
  caseId,
  last,
  canWrite,
}: {
  caseId: string;
  last: AnalysisRun | null;
  canWrite: boolean;
}) {
  const router = useRouter();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [fresh, setFresh] = useState<{ report: AnalysisReport; at: string; ai: boolean } | null>(
    null,
  );
  const report = fresh?.report ?? (last?.status === 'succeeded' ? last.result : null);
  const ai = fresh ? fresh.ai : !!last?.model_provider;

  async function run() {
    setBusy(true);
    try {
      const r = await requestAnalysis(`/api/v1/cases/${caseId}/analyze`);
      setFresh({ report: r.report, at: r.report.generated_at, ai: r.ai });
      router.refresh();
    } catch (e) {
      toast(errorMessage(e), 'danger');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="space-y-5" aria-busy={busy || undefined}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Analyse du dossier</h2>
          <p className="text-sm text-muted">
            {report
              ? `Générée le ${new Date(report.generated_at).toLocaleString('fr-FR')}`
              : 'Synthèse des informations fournies : cohérence, points de vigilance sourcés, questions et checklist de visite.'}
          </p>
        </div>
        {canWrite && (
          <Button onClick={run} loading={busy} variant={report ? 'dark' : 'primary'}>
            {report ? 'Relancer l’analyse' : 'Analyser ce véhicule'}
          </Button>
        )}
      </div>

      {!report && last?.status === 'failed' && (
        <p className="text-sm text-danger">
          La dernière analyse a échoué. Vous pouvez la relancer.
        </p>
      )}
      {!report && !canWrite && (
        <p className="text-sm text-muted">Aucune analyse pour ce dossier.</p>
      )}

      {report && (
        <div className="space-y-5">
          <Block tone="primary" icon={Sparkles} title="Synthèse">
            <div className="flex flex-wrap gap-1.5">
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
              <Badge tone="neutral">
                Dossier complet à {report.listing_completeness.percent} %
              </Badge>
              {report.summary_origin === 'ai_inference' && (
                <Badge tone="warning">Résumé : déduction IA</Badge>
              )}
            </div>
            <p className="text-base leading-relaxed">{report.summary}</p>
          </Block>

          <Block tone="info" icon={ListChecks} title="Contrôles de cohérence">
            <ul className="grid gap-2 md:grid-cols-2">
              {report.consistency_checks.map((c) => (
                <li
                  key={c.id}
                  className={cn(
                    'rounded-md border border-l-4 border-border bg-bg/40 p-3 text-sm',
                    STATUS_BORDER[c.status],
                  )}
                >
                  <div className="mb-1 flex flex-wrap items-center gap-2">
                    <span className="font-medium">{c.label}</span>
                    <Badge tone={STATUS_TONE[c.status]}>{CHECK_STATUS_LABEL[c.status]}</Badge>
                    {c.origin === 'ai_inference' && <Badge tone="warning">Déduction IA</Badge>}
                  </div>
                  <p className="text-muted">{c.explanation}</p>
                  {c.evidence_refs.length > 0 && (
                    <p className="mt-1 text-xs text-muted">
                      Fondé sur : {c.evidence_refs.map((r) => CASE_FIELD_LABEL[r]).join(', ')}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          </Block>

          <Block tone="danger" icon={ShieldAlert} title="Points de vigilance documentés">
            {report.known_watch_points.length === 0 ? (
              <p className="text-sm text-muted">
                Aucune fiche publiée ne couvre ce véhicule : information insuffisante, pas un gage
                de fiabilité.
              </p>
            ) : (
              <ul className="space-y-2">
                {report.known_watch_points.map((w) => (
                  <li
                    key={w.knowledge_item_id}
                    className="rounded-md border border-border bg-bg/40 p-3 text-sm"
                  >
                    <div className="mb-1 flex flex-wrap items-center gap-2">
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
                      <Badge tone={w.applicability === 'confirmed' ? 'info' : 'unknown'}>
                        {w.applicability === 'confirmed'
                          ? 'Concerne cette version'
                          : 'Version à confirmer'}
                      </Badge>
                    </div>
                    <p className="text-xs text-muted">
                      Sources :{' '}
                      {w.source_refs.map((s, i) => (
                        <span key={s.url}>
                          {i > 0 && ', '}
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

          <Block tone="success" icon={HandCoins} title="Négocier le prix">
            {!report.negotiation ? (
              <p className="text-sm text-muted">
                Relancez l’analyse pour obtenir les pistes de négociation.
              </p>
            ) : (
              <>
                {report.negotiation.points.length === 0 ? (
                  <p className="text-sm text-muted">
                    Aucun argument tiré du dossier pour l’instant : il est cohérent et documenté.
                    Appuyez-vous sur la visite et les annonces comparables.
                  </p>
                ) : (
                  <ul className="grid gap-3 md:grid-cols-2">
                    {report.negotiation.points.map((p) => (
                      <li
                        key={p.argument}
                        className="space-y-2 rounded-md border border-success/30 bg-success/5 p-3 text-sm"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold">{p.argument}</span>
                          <Badge tone={p.strength === 'strong' ? 'success' : 'neutral'}>
                            {p.strength === 'strong' ? 'Argument fort' : 'Argument'}
                          </Badge>
                        </div>
                        <p className="text-xs text-muted">Fondé sur : {p.based_on}</p>
                        <blockquote className="border-l-2 border-success/60 pl-3 italic">
                          « {p.how_to_say} »
                        </blockquote>
                      </li>
                    ))}
                  </ul>
                )}
                <ul className="space-y-1 text-sm text-muted">
                  {report.negotiation.tips.map((t) => (
                    <li key={t} className="flex gap-2">
                      <Check className="mt-0.5 size-4 shrink-0 text-success" aria-hidden /> {t}
                    </li>
                  ))}
                </ul>
                <p className="text-xs text-muted">
                  Aucun montant n’est proposé : CheckCar ne dispose pas de source de prix fiable.
                  Fixez votre offre avec des annonces comparables et des devis.
                </p>
              </>
            )}
          </Block>

          <div className="grid gap-5 md:grid-cols-2">
            <Block tone="info" icon={MessageCircleQuestion} title="Questions à poser au vendeur">
              <Numbered items={report.questions_for_seller} />
            </Block>
            <Block tone="success" icon={ClipboardCheck} title="Checklist de visite">
              <Numbered items={report.visit_checklist} />
            </Block>
          </div>

          {report.listing_completeness.missing_items.length > 0 && (
            <Block tone="warning" icon={FileQuestion} title="Éléments manquants">
              <div className="flex flex-wrap gap-2">
                {report.listing_completeness.missing_items.map((m) => (
                  <span
                    key={m}
                    className="rounded-full border border-warning/40 bg-warning/10 px-3 py-1 text-sm"
                  >
                    {m}
                  </span>
                ))}
              </div>
            </Block>
          )}

          <Block tone="muted" icon={Info} title="Prix et limites">
            <p className="text-sm text-muted">
              Estimation de prix indisponible : {report.price_assessment.reason}
            </p>
            <ul className="list-disc space-y-1 pl-5 text-sm text-muted">
              {report.limitations.map((l) => (
                <li key={l}>{l}</li>
              ))}
            </ul>
            <p className="text-xs text-muted">
              Moteur {report.engine_version}
              {ai ? ' · résumé assisté par IA' : ' · sans IA'}. CheckCar ne certifie pas l’état
              mécanique du véhicule.
            </p>
          </Block>
        </div>
      )}
    </Card>
  );
}
