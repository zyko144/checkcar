import { useState } from 'react';
import { Text, TextInput, View } from 'react-native';
import { colors, fontSize, radius, spacing } from '@checkcar/design-tokens';
import { CONFIDENCE_LABEL, DAMAGE_TYPE_LABEL, type PhotoInspection } from '@checkcar/schemas';
import { errorMessage } from '@checkcar/domain';
import { useAuth } from '@/auth';
import { WEB_URL } from '@/supabase';
import { Button, Card, Muted } from '@/ui';

/** Inspection visuelle IA des photos du dossier : indices à vérifier, jamais un diagnostic. */
export function PhotoInspectionCard({
  caseId,
  photoCount,
}: {
  caseId: string;
  photoCount: number;
}) {
  const { session } = useAuth();
  const [declared, setDeclared] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [res, setRes] = useState<PhotoInspection | null>(null);

  async function run() {
    setBusy(true);
    setError(null);
    try {
      const r = await fetch(`${WEB_URL}/api/v1/cases/${caseId}/inspect-photos`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(session ? { Authorization: `Bearer ${session.access_token}` } : {}),
        },
        body: JSON.stringify({ declared }),
      });
      const body = (await r.json().catch(() => ({}))) as {
        inspection?: PhotoInspection;
        error?: string;
      };
      if (!r.ok || !body.inspection) throw { code: body.error ?? 'ai_failed' };
      setRes(body.inspection);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card style={{ gap: spacing[3] }}>
      <Text style={{ color: colors.text, fontWeight: '600', fontSize: fontSize.lg }}>
        Inspection visuelle des photos
      </Text>
      <Muted style={{ fontSize: fontSize.sm }}>
        Déduction IA sur les {photoCount} photo(s) du dossier : rayures, chocs, corrosion, voyants…
        à vérifier sur place.
      </Muted>
      <TextInput
        value={declared}
        onChangeText={setDeclared}
        multiline
        maxLength={2000}
        placeholder="Options annoncées (facultatif) : GPS, caméra de recul…"
        placeholderTextColor={colors.textMuted}
        accessibilityLabel="Options annoncées"
        style={{
          minHeight: 56,
          color: colors.text,
          borderWidth: 1,
          borderColor: colors.border,
          borderRadius: radius.md,
          padding: spacing[3],
        }}
      />
      <Button
        label={busy ? 'Examen des photos…' : 'Inspecter les photos'}
        variant="dark"
        onPress={run}
        loading={busy}
        disabled={!photoCount}
      />
      {!photoCount && (
        <Muted style={{ fontSize: fontSize.xs }}>
          Ajoutez d’abord des photos (celles de l’annonce enregistrées, ou les vôtres).
        </Muted>
      )}
      {error && <Text style={{ color: colors.danger }}>{error}</Text>}
      {res && (
        <View style={{ gap: spacing[2] }}>
          <Text style={{ color: colors.text, fontWeight: '600' }}>
            Indices visibles ({res.damages.length})
          </Text>
          {res.damages.length === 0 ? (
            <Muted style={{ fontSize: fontSize.sm }}>
              Aucun indice repéré : cela ne prouve pas l’absence de dommage.
            </Muted>
          ) : (
            res.damages.map((d, k) => (
              <Muted key={k} style={{ fontSize: fontSize.sm, color: colors.text }}>
                • {DAMAGE_TYPE_LABEL[d.type]} · {d.zone} — {d.description} (photo {d.photo},
                confiance {CONFIDENCE_LABEL[d.confidence].toLowerCase()})
              </Muted>
            ))
          )}
          {res.declared_not_visible.length > 0 && (
            <Muted style={{ fontSize: fontSize.sm }}>
              Annoncé mais non visible : {res.declared_not_visible.join(', ')} (peut ne pas être
              photographié)
            </Muted>
          )}
          {res.visible_not_declared.length > 0 && (
            <Muted style={{ fontSize: fontSize.sm }}>
              Visible mais non annoncé : {res.visible_not_declared.join(', ')}
            </Muted>
          )}
          {res.photo_notes.length > 0 && (
            <Muted style={{ fontSize: fontSize.xs }}>
              Limites des photos : {res.photo_notes.join(' ; ')}
            </Muted>
          )}
          <Muted style={{ fontSize: fontSize.xs }}>
            Indices produits par une IA, possiblement faux ou incomplets. Ni expertise, ni contrôle
            technique.
          </Muted>
        </View>
      )}
    </Card>
  );
}
