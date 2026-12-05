import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, Text, TextInput, View } from 'react-native';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { colors, fontSize, radius, spacing } from '@checkcar/design-tokens';
import { getCase, listListingAdapters, saveCase } from '@checkcar/api-client';
import {
  caseCompleteness,
  errorMessage,
  FUEL_LABEL,
  FUEL_TYPES,
  GEARBOX_LABEL,
  GEARBOX_TYPES,
  normalizeListingUrl,
  parseListingText,
  pickListingAdapter,
  SELLER_LABEL,
  SELLER_TYPES,
  type FuelType,
  type GearboxType,
  type SellerType,
} from '@checkcar/domain';
import { caseActiveSchema, caseDraftSchema, fieldErrors } from '@checkcar/schemas';
import { useAuth } from '@/auth';
import { Chips, CompletenessBar } from '@/cases';
import { supabase } from '@/supabase';
import { Button, EmptyState, Field, Muted, Screen } from '@/ui';

type V = Record<string, string>;
const STEPS = ['Source', 'Identification', 'Annonce'] as const;

/** Assistant en 3 étapes (création) ; avec ?id=… il édite un dossier et n'enregistre que les champs modifiés. */
export default function Analyze() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { session } = useAuth();
  const [step, setStep] = useState(id ? 1 : 0);
  const [v, setV] = useState<V>({});
  const [initial, setInitial] = useState<V>({});
  const [mode, setMode] = useState<'url' | 'manual' | 'text'>('url');
  const [url, setUrl] = useState('');
  const [text, setText] = useState('');
  const [info, setInfo] = useState<string | null>(null);
  const [adapter, setAdapter] = useState('manual-entry');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!id || !supabase) return;
    getCase(supabase, id).then((d) => {
      if (!d) return setFormError('Dossier introuvable.');
      const vals = Object.fromEntries(
        Object.entries(d.case).map(([k, x]) => [k, x == null ? '' : String(x)]),
      );
      setV(vals);
      setInitial(vals);
    });
  }, [id]);

  const set = (k: string) => (t: string) => setV((s) => ({ ...s, [k]: t }));

  async function applySource() {
    setInfo(null);
    if (mode === 'url') {
      const n = normalizeListingUrl(url);
      if (!n) return setErrors({ url: 'Lien invalide' });
      const adapters = supabase ? await listListingAdapters(supabase).catch(() => []) : [];
      const a = pickListingAdapter(n.domain, adapters);
      setAdapter(a.key);
      setV((s) => ({ ...s, source_url: n.url }));
      setInfo(
        `Source ${n.domain} : non intégrée. Le lien est conservé, recopiez les informations.`,
      );
    } else if (mode === 'text') {
      const found = parseListingText(text);
      setAdapter('user-supplied-data');
      setV((s) => ({
        ...s,
        ...Object.fromEntries(Object.entries(found).map(([k, x]) => [k, String(x)])),
      }));
      setInfo(
        Object.keys(found).length
          ? `${Object.keys(found).length} information(s) détectée(s) : vérifiez-les.`
          : 'Aucune information détectée.',
      );
    }
    setErrors({});
    setStep(1);
  }

  async function save(status: 'draft' | 'active') {
    setFormError(null);
    const parsed = (status === 'active' ? caseActiveSchema : caseDraftSchema).safeParse(v);
    if (!parsed.success) {
      const e = fieldErrors(parsed.error);
      setErrors(e);
      setStep(['make', 'model', 'year', 'engine', 'power_hp'].some((k) => e[k]) ? 1 : 2);
      return;
    }
    if (!supabase) return setFormError(errorMessage({ code: 'not_configured' }));
    const data = parsed.data as Record<string, unknown>;
    // en édition : uniquement les champs modifiés, pour ne pas écraser leur provenance
    const values = id
      ? Object.fromEntries(
          Object.keys(data)
            .filter((k) => (v[k] ?? '') !== (initial[k] ?? ''))
            .map((k) => [k, data[k] ?? null]),
        )
      : {
          ...Object.fromEntries(Object.entries(data).filter(([, x]) => x != null)),
          listing_adapter: adapter,
        };
    setSaving(true);
    try {
      const cid = await saveCase(supabase, {
        id: id ?? null,
        values: { ...values, ...(status === 'active' || !id ? { status } : {}) },
        sources:
          !id && v.source_url
            ? { source_url: { source_type: 'user_input', source_ref: adapter } }
            : {},
      });
      router.replace(`/vehicle/${cid}`);
    } catch (e) {
      setFormError(errorMessage(e));
    } finally {
      setSaving(false);
    }
  }

  if (!session)
    return (
      <Screen>
        <Stack.Screen
          options={{
            headerShown: true,
            title: 'Analyser une annonce',
            headerStyle: { backgroundColor: colors.bg },
            headerTintColor: colors.text,
          }}
        />
        <EmptyState
          icon="account-lock-outline"
          title="Connectez-vous"
          description="Créez un compte gratuit pour enregistrer vos dossiers."
          action={<Button label="Se connecter" onPress={() => router.push('/login')} />}
        />
      </Screen>
    );

  const comp = caseCompleteness(caseDraftSchema.safeParse(v).data ?? {});
  const input = {
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.bgElevated,
    color: colors.text,
    padding: spacing[4],
    fontSize: fontSize.md,
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.bg }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <Stack.Screen
        options={{
          headerShown: true,
          title: id ? 'Modifier le dossier' : 'Analyser une annonce',
          headerStyle: { backgroundColor: colors.bg },
          headerTintColor: colors.text,
          headerBackTitle: 'Retour',
        }}
      />
      <Screen>
        <View
          style={{ flexDirection: 'row', gap: spacing[2] }}
          accessibilityRole="progressbar"
          accessibilityLabel={`Étape ${step + 1} sur 3 : ${STEPS[step]}`}
        >
          {STEPS.map((label, i) => (
            <View key={label} style={{ flex: 1, gap: 4 }}>
              <View
                style={{
                  height: 4,
                  borderRadius: 2,
                  backgroundColor: i <= step ? colors.primary : colors.border,
                }}
              />
              <Text
                style={{
                  color: i === step ? colors.text : colors.textMuted,
                  fontSize: fontSize.xs,
                }}
              >
                {label}
              </Text>
            </View>
          ))}
        </View>

        {formError && (
          <Text accessibilityRole="alert" style={{ color: colors.danger }}>
            {formError}
          </Text>
        )}
        {info && step > 0 && <Muted style={{ fontSize: fontSize.sm }}>{info}</Muted>}

        {step === 0 && (
          <View style={{ gap: spacing[4] }}>
            <Chips
              value={mode}
              options={['url', 'manual', 'text'] as const}
              onChange={(m) => m && setMode(m)}
              labels={{ url: 'Lien d’annonce', manual: 'Saisie manuelle', text: 'Coller le texte' }}
            />
            {mode === 'url' && (
              <Field
                label="Lien de l’annonce"
                value={url}
                onChangeText={setUrl}
                autoCapitalize="none"
                keyboardType="url"
                placeholder="https://…"
                error={errors.url}
              />
            )}
            {mode === 'text' && (
              <TextInput
                value={text}
                onChangeText={setText}
                multiline
                placeholder="Collez le texte de l’annonce"
                placeholderTextColor={colors.textMuted}
                accessibilityLabel="Texte de l’annonce"
                style={[input, { minHeight: 140, textAlignVertical: 'top' }]}
              />
            )}
            {mode === 'manual' && (
              <Muted>Renseignez ce que vous savez ; le reste restera « à confirmer ».</Muted>
            )}
            <Button
              label="Continuer"
              onPress={mode === 'manual' ? () => setStep(1) : applySource}
              disabled={(mode === 'url' && !url.trim()) || (mode === 'text' && !text.trim())}
            />
          </View>
        )}

        {step === 1 && (
          <View style={{ gap: spacing[4] }}>
            <Field
              label="Marque"
              value={v.make ?? ''}
              onChangeText={set('make')}
              error={errors.make}
            />
            <Field
              label="Modèle"
              value={v.model ?? ''}
              onChangeText={set('model')}
              error={errors.model}
            />
            <Field
              label="Année"
              value={v.year ?? ''}
              onChangeText={set('year')}
              keyboardType="number-pad"
              error={errors.year}
            />
            <Field
              label="Motorisation / version"
              value={v.engine ?? ''}
              onChangeText={set('engine')}
              placeholder="Vide si inconnue"
              error={errors.engine}
            />
            <Text style={{ color: colors.text, fontWeight: '500' }}>Carburant</Text>
            <Chips
              value={v.fuel as FuelType}
              options={FUEL_TYPES}
              labels={FUEL_LABEL}
              onChange={set('fuel')}
            />
            <Text style={{ color: colors.text, fontWeight: '500' }}>Boîte de vitesses</Text>
            <Chips
              value={v.gearbox as GearboxType}
              options={GEARBOX_TYPES}
              labels={GEARBOX_LABEL}
              onChange={set('gearbox')}
            />
            <Field
              label="Puissance (ch)"
              value={v.power_hp ?? ''}
              onChangeText={set('power_hp')}
              keyboardType="number-pad"
              error={errors.power_hp}
            />
            <View style={{ flexDirection: 'row', gap: spacing[2] }}>
              {!id && (
                <View style={{ flex: 1 }}>
                  <Button label="Retour" variant="secondary" onPress={() => setStep(0)} />
                </View>
              )}
              <View style={{ flex: 1 }}>
                <Button label="Continuer" onPress={() => setStep(2)} />
              </View>
            </View>
          </View>
        )}

        {step === 2 && (
          <View style={{ gap: spacing[4] }}>
            <Field
              label="Kilométrage (km)"
              value={v.mileage_km ?? ''}
              onChangeText={set('mileage_km')}
              keyboardType="number-pad"
              error={errors.mileage_km}
            />
            <Field
              label="Prix demandé (€)"
              value={v.price_eur ?? ''}
              onChangeText={set('price_eur')}
              keyboardType="number-pad"
              error={errors.price_eur}
            />
            <Text style={{ color: colors.text, fontWeight: '500' }}>Vendeur</Text>
            <Chips
              value={v.seller_type as SellerType}
              options={SELLER_TYPES}
              labels={SELLER_LABEL}
              onChange={set('seller_type')}
            />
            <Field
              label="Lien de l’annonce"
              value={v.source_url ?? ''}
              onChangeText={set('source_url')}
              autoCapitalize="none"
              keyboardType="url"
              error={errors.source_url}
            />
            <Field
              label="Notes privées"
              value={v.private_notes ?? ''}
              onChangeText={set('private_notes')}
              multiline
            />
            <CompletenessBar c={comp} />
            <Button
              label={id ? 'Enregistrer' : 'Créer le dossier'}
              onPress={() => save(id ? 'draft' : 'active')}
              loading={saving}
            />
            {!id && (
              <Button
                label="Enregistrer en brouillon"
                variant="secondary"
                onPress={() => save('draft')}
                disabled={saving}
              />
            )}
            <Pressable
              onPress={() => setStep(1)}
              accessibilityRole="button"
              style={{ alignItems: 'center', padding: spacing[2] }}
            >
              <Text style={{ color: colors.primaryLight }}>Retour à l’identification</Text>
            </Pressable>
          </View>
        )}
      </Screen>
    </KeyboardAvoidingView>
  );
}
