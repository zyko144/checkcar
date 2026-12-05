'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ExternalLink, Sparkles } from 'lucide-react';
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

function List({ title, items }: { title: string; items: string[] }) {
  if (!items.length) return null;
  return (
    <section>
      <h3 className="mb-2 font-semibold">{title}</h3>
      <ul className="list-disc space-y-1 pl-5 text-sm">
        {items.map((i) => (
          <li key={i}>{i}</li>
        ))}
      </ul>
    </section>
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
          <Button onClick={run} loading={busy} variant={report ? 'secondary' : 'primary'}>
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
        <>
          <div className="space-y-2">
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
                <Badge tone="warning">
                  <Sparkles className="size-3" aria-hidden /> Résumé : déduction IA
                </Badge>
              )}
            </div>
            <p>{report.summary}</p>
          </div>

          <section>
            <h3 className="mb-2 font-semibold">Contrôles de cohérence</h3>
            <ul className="space-y-2">
              {report.consistency_checks.map((c) => (
                <li key={c.id} className="rounded-md border border-border p-3 text-sm">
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
          </section>

          <section>
            <h3 className="mb-2 font-semibold">Points de vigilance documentés</h3>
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
                    className="rounded-md border border-border p-3 text-sm"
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
                          : 'Possible (version à confirmer)'}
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
          </section>

          <div className="grid gap-5 md:grid-cols-2">
            <List title="Questions à poser au vendeur" items={report.questions_for_seller} />
            <List title="Checklist de visite" items={report.visit_checklist} />
          </div>
          <List title="Éléments manquants" items={report.listing_completeness.missing_items} />

          <section className="rounded-md bg-bg-elevated p-3 text-sm">
            <h3 className="mb-1 font-semibold">Prix</h3>
            <p className="text-muted">Estimation indisponible : {report.price_assessment.reason}</p>
          </section>
          <List title="Limites de cette analyse" items={report.limitations} />
          <p className="text-xs text-muted">
            Moteur {report.engine_version}
            {ai ? ' · résumé assisté par IA' : ' · sans IA'}. CheckCar ne certifie pas l’état
            mécanique du véhicule.
          </p>
        </>
      )}
    </Card>
  );
}
