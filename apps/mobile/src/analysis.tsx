import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { colors, fontSize, spacing } from '@checkcar/design-tokens';
import { latestAnalysis, requestAnalysis } from '@checkcar/api-client';
import {
  CHECK_STATUS_LABEL,
  MATCH_LABEL,
  errorMessage,
  type AnalysisReport,
  type CheckStatus,
} from '@checkcar/domain';
import { useAuth } from '@/auth';
import { supabase, WEB_URL } from '@/supabase';
import { Button, Card, Muted } from '@/ui';

const TONE: Record<CheckStatus, string> = {
  ok: colors.success,
  to_verify: colors.warning,
  inconsistent: colors.danger,
  unknown: colors.textMuted,
};

function Bullets({ title, items }: { title: string; items: string[] }) {
  if (!items.length) return null;
  return (
    <View style={{ gap: 4 }}>
      <Text style={{ color: colors.text, fontWeight: '600' }}>{title}</Text>
      {items.map((i) => (
        <Muted key={i} style={{ fontSize: fontSize.sm }}>
          • {i}
        </Muted>
      ))}
    </View>
  );
}

export function AnalysisCard({ caseId, canWrite }: { caseId: string; canWrite: boolean }) {
  const { session } = useAuth();
  const [report, setReport] = useState<AnalysisReport | null>(null);
  const [state, setState] = useState<'loading' | 'idle' | 'running'>('loading');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!supabase) return;
    latestAnalysis(supabase, caseId)
      .then((r) => setReport(r?.status === 'succeeded' ? r.result : null))
      .catch(() => {})
      .finally(() => setState('idle'));
  }, [caseId]);

  async function run() {
    setState('running');
    setError(null);
    try {
      setReport(
        (await requestAnalysis(`${WEB_URL}/api/v1/cases/${caseId}/analyze`, session?.access_token))
          .report,
      );
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setState('idle');
    }
  }

  return (
    <Card style={{ gap: spacing[3] }}>
      <Text style={{ color: colors.text, fontWeight: '600', fontSize: fontSize.lg }}>
        Analyse du dossier
      </Text>
      {state === 'loading' && <Muted>Chargement…</Muted>}
      {error && <Text style={{ color: colors.danger }}>{error}</Text>}
      {state !== 'loading' && !report && (
        <Muted style={{ fontSize: fontSize.sm }}>
          Cohérence, points de vigilance sourcés, questions et checklist de visite.
        </Muted>
      )}
      {report && (
        <>
          <Muted style={{ fontSize: fontSize.xs }}>
            {MATCH_LABEL[report.vehicle_match.status]} · complet à{' '}
            {report.listing_completeness.percent} % ·{' '}
            {new Date(report.generated_at).toLocaleDateString('fr-FR')}
            {report.summary_origin === 'ai_inference' ? ' · résumé : déduction IA' : ''}
          </Muted>
          <Text style={{ color: colors.text }}>{report.summary}</Text>
          {report.consistency_checks.map((c) => (
            <View
              key={c.id}
              style={{
                borderTopWidth: 1,
                borderTopColor: colors.border,
                paddingTop: spacing[2],
                gap: 2,
              }}
            >
              <Text style={{ color: colors.text, fontWeight: '500' }}>
                {c.label}{' '}
                <Text style={{ color: TONE[c.status], fontSize: fontSize.xs }}>
                  · {CHECK_STATUS_LABEL[c.status]}
                  {c.origin === 'ai_inference' ? ' · Déduction IA' : ''}
                </Text>
              </Text>
              <Muted style={{ fontSize: fontSize.sm }}>{c.explanation}</Muted>
            </View>
          ))}
          {report.negotiation && (
            <View
              style={{
                gap: spacing[2],
                borderTopWidth: 1,
                borderTopColor: colors.border,
                paddingTop: spacing[3],
              }}
            >
              <Text style={{ color: colors.success, fontWeight: '700', fontSize: fontSize.md }}>
                💶 Négocier le prix
              </Text>
              {report.negotiation.points.length === 0 ? (
                <Muted style={{ fontSize: fontSize.sm }}>
                  Pas d’argument tiré du dossier : appuyez-vous sur la visite et les annonces
                  comparables.
                </Muted>
              ) : (
                report.negotiation.points.map((p) => (
                  <View
                    key={p.argument}
                    style={{
                      gap: 2,
                      borderLeftWidth: 3,
                      borderLeftColor: colors.success,
                      paddingLeft: spacing[3],
                    }}
                  >
                    <Text style={{ color: colors.text, fontWeight: '600' }}>{p.argument}</Text>
                    <Muted style={{ fontSize: fontSize.xs }}>Fondé sur : {p.based_on}</Muted>
                    <Text
                      style={{ color: colors.text, fontStyle: 'italic', fontSize: fontSize.sm }}
                    >
                      « {p.how_to_say} »
                    </Text>
                  </View>
                ))
              )}
              <Bullets title="Conseils" items={report.negotiation.tips} />
            </View>
          )}
          <Bullets title="Questions à poser au vendeur" items={report.questions_for_seller} />
          <Bullets title="Checklist de visite" items={report.visit_checklist} />
          <Bullets title="Éléments manquants" items={report.listing_completeness.missing_items} />
          <Bullets
            title="Limites"
            items={[`Prix : estimation indisponible.`, ...report.limitations]}
          />
        </>
      )}
      {canWrite && (
        <Button
          label={report ? 'Relancer l’analyse' : 'Analyser ce véhicule'}
          onPress={run}
          loading={state === 'running'}
          variant={report ? 'secondary' : 'primary'}
        />
      )}
    </Card>
  );
}
