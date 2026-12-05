import { useEffect, useState } from 'react';
import { Pressable, ScrollView, Text } from 'react-native';
import { Stack } from 'expo-router';
import { colors, fontSize, radius, spacing } from '@checkcar/design-tokens';
import { compareData, listCases, type CaseListItem } from '@checkcar/api-client';
import {
  bestByCriterion,
  caseCompleteness,
  caseTitle,
  COMPARE_MAX,
  COMPARE_MIN,
  DOCUMENT_TYPE_LABEL,
  FUEL_LABEL,
  KEY_DOCUMENTS,
  SEVERITY_LABEL,
  formatKm,
  formatPrice,
  type CompareCriterion,
  type CompareRow,
} from '@checkcar/domain';
import { friendlyError } from '@/inspection';
import { supabase } from '@/supabase';
import { Button, Card, Muted, Screen } from '@/ui';

type Data = Awaited<ReturnType<typeof compareData>>;

export default function CompareScreen() {
  const [cases, setCases] = useState<CaseListItem[] | null>(null);
  const [picked, setPicked] = useState<string[]>([]);
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (supabase)
      listCases(supabase, { status: 'open' })
        .then(setCases)
        .catch((e) => setError(friendlyError(e)));
  }, []);

  async function run() {
    if (!supabase) return;
    setBusy(true);
    try {
      setData(await compareData(supabase, picked));
      setError(null);
    } catch (e) {
      setError(friendlyError(e));
    } finally {
      setBusy(false);
    }
  }

  const header = (
    <Stack.Screen
      options={{
        title: 'Comparateur',
        headerShown: true,
        headerStyle: { backgroundColor: colors.bg },
        headerTintColor: colors.text,
      }}
    />
  );

  if (data) {
    const rows: CompareRow[] = data.map((c) => ({
      id: c.id,
      title: caseTitle(c),
      price_eur: c.price_eur,
      mileage_km: c.mileage_km,
      year: c.year,
      completeness: caseCompleteness(c, c.photoCount).percent,
      documentTypes: c.documentTypes,
    }));
    const best = (k: CompareCriterion, id: string) => bestByCriterion(rows, k)?.includes(id);
    const val = (ok: boolean | undefined, text: string | null) => (
      <Text
        style={{
          color: text == null ? colors.textMuted : ok ? colors.success : colors.text,
          fontWeight: ok ? '700' : '400',
          fontStyle: text == null ? 'italic' : 'normal',
        }}
      >
        {text ?? 'Inconnu'}
      </Text>
    );
    return (
      <Screen>
        {header}
        <Muted style={{ fontSize: fontSize.sm }}>
          En vert : le meilleur parmi les valeurs connues. Une valeur inconnue n’est jamais comptée
          comme bonne.
        </Muted>
        <ScrollView horizontal contentContainerStyle={{ gap: spacing[3] }}>
          {data.map((c) => (
            <Card key={c.id} style={{ width: 240, gap: spacing[2] }}>
              <Text style={{ color: colors.text, fontWeight: '700', fontSize: fontSize.md }}>
                {caseTitle(c)}
              </Text>
              {val(best('price_eur', c.id), c.price_eur != null ? formatPrice(c.price_eur) : null)}
              {val(best('mileage_km', c.id), c.mileage_km != null ? formatKm(c.mileage_km) : null)}
              {val(best('year', c.id), c.year != null ? String(c.year) : null)}
              {val(false, c.engine ?? null)}
              {val(false, c.fuel ? FUEL_LABEL[c.fuel] : null)}
              {val(
                best('completeness', c.id),
                `Dossier complet à ${rows.find((r) => r.id === c.id)!.completeness} %`,
              )}
              <Text style={{ color: colors.text, fontWeight: '600', marginTop: spacing[2] }}>
                Documents clés
              </Text>
              {KEY_DOCUMENTS.map((d) => (
                <Muted
                  key={d}
                  style={{
                    fontSize: fontSize.xs,
                    color: c.documentTypes.includes(d) ? colors.text : colors.textMuted,
                  }}
                >
                  {c.documentTypes.includes(d) ? '✓' : '✗ manquant :'} {DOCUMENT_TYPE_LABEL[d]}
                </Muted>
              ))}
              <Text style={{ color: colors.text, fontWeight: '600', marginTop: spacing[2] }}>
                Vigilance sourcée
              </Text>
              {c.watch.length ? (
                c.watch.map((w) => (
                  <Muted key={w.id} style={{ fontSize: fontSize.xs }}>
                    • {w.title} ({SEVERITY_LABEL[w.severity]})
                  </Muted>
                ))
              ) : (
                <Muted style={{ fontSize: fontSize.xs }}>
                  Aucune fiche publiée (information insuffisante)
                </Muted>
              )}
            </Card>
          ))}
        </ScrollView>
        <Muted style={{ fontSize: fontSize.xs }}>
          Pas de gagnant désigné : comparez selon vos priorités. Le classement pondéré est
          disponible sur le web.
        </Muted>
        <Button label="Changer la sélection" variant="secondary" onPress={() => setData(null)} />
      </Screen>
    );
  }

  return (
    <Screen>
      {header}
      <Muted>
        Choisissez {COMPARE_MIN} à {COMPARE_MAX} véhicules.
      </Muted>
      {error && <Text style={{ color: colors.danger }}>{error}</Text>}
      {!cases && !error && <Muted>Chargement…</Muted>}
      {cases?.map((c) => {
        const on = picked.includes(c.id);
        return (
          <Pressable
            key={c.id}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: on }}
            onPress={() =>
              setPicked((p) =>
                on ? p.filter((x) => x !== c.id) : p.length < COMPARE_MAX ? [...p, c.id] : p,
              )
            }
            style={{
              minHeight: 56,
              padding: spacing[3],
              borderRadius: radius.md,
              borderWidth: 2,
              borderColor: on ? colors.action : colors.border,
              gap: 2,
            }}
          >
            <Text style={{ color: colors.text, fontWeight: '600' }}>
              {on ? '☑ ' : '☐ '}
              {caseTitle(c)}
            </Text>
            <Muted style={{ fontSize: fontSize.sm }}>
              {formatPrice(c.price_eur)} · {formatKm(c.mileage_km)}
            </Muted>
          </Pressable>
        );
      })}
      <Button
        label={`Comparer (${picked.length})`}
        onPress={run}
        loading={busy}
        disabled={picked.length < COMPARE_MIN}
      />
    </Screen>
  );
}
