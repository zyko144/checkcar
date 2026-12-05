import type { Metadata } from 'next';
import { FileDown, ShieldCheck } from 'lucide-react';
import {
  CASE_FIELDS,
  CASE_FIELD_LABEL,
  CHECK_STATUS_LABEL,
  DOCUMENT_TYPE_LABEL,
  PROVENANCE_LABEL,
  SEVERITY_LABEL,
  VISIT_STATUS_LABEL,
  caseTitle,
  formatCaseValue,
  needsProfessionalAdvice,
  visitSteps,
} from '@checkcar/domain';
import { Logo } from '@/components/logo';
import { buttonClass } from '@/components/ui/button';
import { Badge, Card, EmptyState } from '@/components/ui/display';
import { loadShared } from '@/server/shared';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: 'Rapport partagé',
  robots: { index: false, follow: false },
  referrer: 'no-referrer',
};

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Card className="space-y-3">
      <h2 className="text-lg font-semibold">{title}</h2>
      {children}
    </Card>
  );
}

export default async function SharedPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const r = await loadShared(token);
  if (!r)
    return (
      <main className="mx-auto max-w-xl px-4 py-16">
        <EmptyState
          icon={ShieldCheck}
          title="Lien indisponible"
          description="Ce lien de partage n’existe pas, a expiré ou a été désactivé par son auteur."
        />
      </main>
    );
  const values = r.values ?? r.vehicle;
  const filled = CASE_FIELDS.filter((f) => values[f] != null && f !== 'source_url');
  const unknown = CASE_FIELDS.filter((f) => values[f] == null && f !== 'source_url');

  return (
    <main className="mx-auto max-w-3xl space-y-5 px-4 py-8">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <Logo />
        <a href={`/api/v1/share/${token}/report`} className={buttonClass('secondary', 'sm')}>
          <FileDown className="size-4" aria-hidden /> PDF
        </a>
      </header>
      <div>
        <p className="text-sm text-muted">
          Rapport partagé via CheckCar · valable jusqu’au{' '}
          {new Date(r.expires_at).toLocaleDateString('fr-FR')}
        </p>
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{caseTitle(values)}</h1>
        <p className="mt-1 text-xs text-muted">
          Informations fournies par l’auteur du dossier, à confirmer. CheckCar ne certifie pas
          l’état mécanique du véhicule.
        </p>
      </div>

      {r.sections.includes('vehicle') && (
        <Section title="Caractéristiques">
          <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
            {filled.map((f) => (
              <div key={f}>
                <dt className="text-xs text-muted">{CASE_FIELD_LABEL[f]}</dt>
                <dd>
                  {formatCaseValue(f, values[f])}{' '}
                  <span className="text-xs text-muted">
                    · {PROVENANCE_LABEL[r.provenance?.[f] ?? 'user_input']}
                  </span>
                </dd>
              </div>
            ))}
          </dl>
          {unknown.length > 0 && (
            <p className="text-sm text-muted">
              Inconnu : {unknown.map((f) => CASE_FIELD_LABEL[f]).join(', ')}.
            </p>
          )}
        </Section>
      )}

      {r.sections.includes('analysis') && (
        <Section title="Analyse">
          {!r.analysis ? (
            <p className="text-sm text-muted">Aucune analyse n’a encore été réalisée.</p>
          ) : (
            <>
              <p>
                {r.analysis.summary}{' '}
                {r.analysis.summary_origin === 'ai_inference' && (
                  <Badge tone="warning">Déduction IA</Badge>
                )}
              </p>
              <ul className="space-y-1 text-sm">
                {r.analysis.consistency_checks.map((c) => (
                  <li key={c.id}>
                    <span className="font-medium">{c.label}</span> — {CHECK_STATUS_LABEL[c.status]}
                    {c.origin === 'ai_inference' && ' (déduction IA)'} :{' '}
                    <span className="text-muted">{c.explanation}</span>
                  </li>
                ))}
              </ul>
              <h3 className="font-semibold">Points de vigilance documentés</h3>
              {r.analysis.known_watch_points.length === 0 ? (
                <p className="text-sm text-muted">
                  Aucune fiche publiée ne couvre ce véhicule : information insuffisante.
                </p>
              ) : (
                <ul className="space-y-1 text-sm">
                  {r.analysis.known_watch_points.map((w) => (
                    <li key={w.knowledge_item_id}>
                      {w.title} — {SEVERITY_LABEL[w.severity]}
                      {w.applicability === 'possible' && ' (version à confirmer)'} · sources :{' '}
                      {w.source_refs.map((s, i) => (
                        <span key={s.url}>
                          {i > 0 && ', '}
                          <a
                            href={s.url}
                            target="_blank"
                            rel="noopener noreferrer nofollow"
                            className="text-primary-light hover:underline"
                          >
                            {s.publisher}
                          </a>
                        </span>
                      ))}
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
        </Section>
      )}

      {r.sections.includes('documents') && (
        <Section title="Documents fournis">
          {r.documents?.length ? (
            <ul className="list-disc space-y-1 pl-5 text-sm">
              {r.documents.map((d, i) => (
                <li key={i}>
                  {DOCUMENT_TYPE_LABEL[d.document_type]}
                  {d.document_date && ` (${new Date(d.document_date).toLocaleDateString('fr-FR')})`}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted">Aucun document fourni.</p>
          )}
          <p className="text-xs text-muted">
            Liste seulement : les fichiers ne sont pas partagés et ne sont pas vérifiés par
            CheckCar.
          </p>
        </Section>
      )}

      {r.sections.includes('visit') && (
        <Section title="Observations de visite">
          {!r.visit ? (
            <p className="text-sm text-muted">Aucune visite enregistrée.</p>
          ) : (
            <>
              {visitSteps(r.visit.items).map((s) => (
                <div key={s}>
                  <h3 className="font-medium">{s}</h3>
                  <ul className="text-sm">
                    {r
                      .visit!.items.filter((i) => i.step === s)
                      .map((i) => (
                        <li
                          key={i.item_key}
                          className={i.status === 'issue_found' ? 'text-danger' : ''}
                        >
                          {i.label} — {VISIT_STATUS_LABEL[i.status]}
                          {i.note && <span className="text-muted"> : {i.note}</span>}
                        </li>
                      ))}
                  </ul>
                </div>
              ))}
              {needsProfessionalAdvice(r.visit.items) && (
                <p className="text-sm font-medium text-danger">
                  Problèmes relevés sur des points importants : avis d’un professionnel recommandé.
                </p>
              )}
              <p className="text-xs text-muted">
                Observations saisies par l’auteur, pas un contrôle technique réglementaire.
              </p>
            </>
          )}
        </Section>
      )}
    </main>
  );
}
