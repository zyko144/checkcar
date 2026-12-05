import { useCallback, useEffect, useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { colors, fontSize, radius, spacing } from '@checkcar/design-tokens';
import {
  deleteCase,
  listCases,
  type CaseListItem,
  type ListCasesOptions,
} from '@checkcar/api-client';
import {
  caseCompleteness,
  caseTitle,
  COMPLETENESS_LABEL,
  errorMessage,
  formatKm,
  formatPrice,
  PROVENANCE_LABEL,
  TRACKING_STATUS_LABEL,
  type Completeness,
  type Provenance,
} from '@checkcar/domain';
import { supabase } from './supabase';
import { Card } from './ui';

/** Liste rechargée à chaque retour sur l'écran (création / modification ailleurs). */
export function useCases(opts: ListCasesOptions, enabled: boolean) {
  const [data, setData] = useState<CaseListItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const key = JSON.stringify(opts);
  const load = useCallback(async () => {
    if (!supabase || !enabled) return;
    setLoading(true);
    try {
      setData(await listCases(supabase, JSON.parse(key)));
      setError(null);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setLoading(false);
    }
  }, [key, enabled]);
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );
  useEffect(() => {
    load();
  }, [load]);
  return { data, error, loading, reload: load };
}

const PROV_COLOR: Record<Provenance, string> = {
  user_input: colors.primaryLight,
  document: colors.success,
  external_source: colors.textMuted,
  ai_inference: colors.warning,
  unknown: colors.textMuted,
};

export function ProvenancePill({ p }: { p: Provenance }) {
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        alignSelf: 'flex-start',
        borderWidth: 1,
        borderStyle: p === 'unknown' ? 'dashed' : 'solid',
        borderColor: colors.border,
        borderRadius: radius.full,
        paddingHorizontal: 8,
        paddingVertical: 2,
      }}
    >
      <MaterialCommunityIcons
        name={p === 'unknown' ? 'help-circle-outline' : 'information-outline'}
        size={12}
        color={PROV_COLOR[p]}
      />
      <Text style={{ color: PROV_COLOR[p], fontSize: fontSize.xs }}>{PROVENANCE_LABEL[p]}</Text>
    </View>
  );
}

/** Complétude du dossier — mesure les informations renseignées, pas l'état du véhicule. */
export function CompletenessBar({ c }: { c: Completeness }) {
  const color =
    c.level === 'high' ? colors.success : c.level === 'medium' ? colors.warning : colors.danger;
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={`Complétude du dossier ${c.percent} %`}
      style={{ gap: 6 }}
    >
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Text style={{ color: colors.text, fontSize: fontSize.sm, fontWeight: '500' }}>
          {COMPLETENESS_LABEL[c.level]}
        </Text>
        <Text style={{ color: colors.textMuted, fontSize: fontSize.sm }}>
          Complétude {c.percent} %
        </Text>
      </View>
      <View style={{ height: 6, borderRadius: 3, backgroundColor: colors.border }}>
        <View
          style={{ height: 6, borderRadius: 3, width: `${c.percent}%`, backgroundColor: color }}
        />
      </View>
    </View>
  );
}

export function CaseRow({ c, onDeleted }: { c: CaseListItem; onDeleted?: () => void }) {
  const comp = caseCompleteness(c, c.photoCount);
  const askDelete = () =>
    Alert.alert('Supprimer ce dossier ?', caseTitle(c), [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Supprimer',
        style: 'destructive',
        onPress: () =>
          supabase &&
          deleteCase(supabase, c.id).then(onDeleted, (e) =>
            Alert.alert('Suppression impossible', errorMessage(e)),
          ),
      },
    ]);
  return (
    <Card
      label={caseTitle(c)}
      onLongPress={askDelete}
      onPress={() => router.push(`/vehicle/${c.id}`)}
      style={{ gap: spacing[2] }}
    >
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: spacing[2] }}>
        <Text
          style={{ color: colors.text, fontSize: fontSize.md, fontWeight: '600', flex: 1 }}
          numberOfLines={2}
        >
          {caseTitle(c)}
        </Text>
        {c.saved && (
          <MaterialCommunityIcons
            name="heart"
            size={18}
            color={colors.primary}
            accessibilityLabel="Favori"
          />
        )}
      </View>
      <Text style={{ color: colors.text, fontSize: fontSize.lg, fontWeight: '700' }}>
        {formatPrice(c.price_eur)}
      </Text>
      <Text style={{ color: colors.textMuted }}>
        {formatKm(c.mileage_km)} · {c.year ?? 'année à confirmer'} ·{' '}
        {TRACKING_STATUS_LABEL[c.tracking_status]}
        {c.status === 'draft' ? ' · Brouillon' : ''}
      </Text>
      {c.favoriteNote ? (
        <Text style={{ color: colors.textMuted, fontSize: fontSize.sm }} numberOfLines={2}>
          📝 {c.favoriteNote}
        </Text>
      ) : null}
      <CompletenessBar c={comp} />
    </Card>
  );
}

export function Chips<T extends string>({
  value,
  options,
  onChange,
  labels,
}: {
  value: T | '' | undefined;
  options: readonly T[];
  onChange: (v: T | '') => void;
  labels: Record<T, string>;
}) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2] }}>
      {options.map((o) => {
        const on = value === o;
        return (
          <Pressable
            key={o}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            onPress={() => onChange(on ? '' : o)}
            style={{
              minHeight: 44,
              paddingHorizontal: spacing[4],
              justifyContent: 'center',
              borderRadius: radius.full,
              borderWidth: 1,
              borderColor: on ? colors.primary : colors.border,
              backgroundColor: on ? 'rgba(47,128,255,0.15)' : colors.surface,
            }}
          >
            <Text style={{ color: colors.text }}>{labels[o]}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}
