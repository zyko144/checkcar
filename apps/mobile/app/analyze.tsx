import { useEffect, useState } from 'react';
import { Image, KeyboardAvoidingView, Platform, Text, TextInput, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { colors, fontSize, radius, spacing } from '@checkcar/design-tokens';
import {
  extractListingFromScreenshots,
  getCase,
  saveCase,
  uploadCasePhoto,
  type SaveCaseInput,
} from '@checkcar/api-client';
import {
  caseCompleteness,
  CASE_FIELD_LABEL,
  errorMessage,
  FUEL_LABEL,
  FUEL_TYPES,
  GEARBOX_LABEL,
  GEARBOX_TYPES,
  SELLER_LABEL,
  SELLER_TYPES,
  smartPaste,
  type CaseField,
  type FuelType,
  type GearboxType,
  type SellerType,
} from '@checkcar/domain';
import { caseDraftSchema, fieldErrors } from '@checkcar/schemas';
import { useAuth } from '@/auth';
import { Chips, CompletenessBar } from '@/cases';
import { cleanImages, pickCleanImages, readFile, type CleanImage } from '@/images';
import { supabase, WEB_URL } from '@/supabase';
import { Button, EmptyState, Field, Muted, Screen, ImportTile } from '@/ui';
import { RecentShotsSheet, type RecentShot } from '@/recent-shots';

type V = Record<string, string>;
const MAX_SHOTS = 4;

/**
 * Un seul écran : lien ou texte (le lien copié est repris automatiquement), captures lues par l'IA, un bouton.
 * Avec ?id=… : modification d'un dossier, seuls les champs modifiés sont envoyés.
 */
export default function Analyze() {
  const {
    id,
    url: sharedUrl,
    text: sharedText,
  } = useLocalSearchParams<{ id?: string; url?: string; text?: string }>();
  const { session } = useAuth();
  const [paste, setPaste] = useState('');
  const [site, setSite] = useState<string | null>(null);
  const [v, setV] = useState<V>({});
  const [initial, setInitial] = useState<V>({});
  const [fromShot, setFromShot] = useState<Set<string>>(new Set());
  const [shots, setShots] = useState<CleanImage[]>([]);
  const [reading, setReading] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [recentOpen, setRecentOpen] = useState(false);

  function onPaste(text: string) {
    setPaste(text);
    const r = smartPaste(text);
    if (r.url) {
      setSite(r.site);
      setV((s) => ({ ...s, source_url: r.url! }));
    }
    setV((s) => ({
      ...s,
      ...Object.fromEntries(Object.entries(r.values).map(([k, x]) => [k, String(x)])),
    }));
  }

  useEffect(() => {
    if (id && supabase) {
      getCase(supabase, id).then((d) => {
        if (!d) return setMsg('Dossier introuvable.');
        const vals = Object.fromEntries(
          Object.entries(d.case).map(([k, x]) => [k, x == null ? '' : String(x)]),
        );
        setV(vals);
        setInitial(vals);
      });
      return;
    }
    const shared = [sharedText, sharedUrl].filter(Boolean).join(' ');
    if (shared) return onPaste(shared);
    // Lien d'annonce copié juste avant ? On le reprend directement.
    Clipboard.getStringAsync()
      .then((c) => {
        if (c && /https?:\/\/\S+/.test(c) && c.length < 3000) onPaste(c);
      })
      .catch(() => {});
  }, [id]);

  async function addShots(fromRecent?: RecentShot[]) {
    try {
      const picked = fromRecent
        ? await cleanImages(fromRecent.slice(0, MAX_SHOTS - shots.length))
        : await pickCleanImages(MAX_SHOTS - shots.length);
      if (!picked.length) return;
      const all = [...shots, ...picked];
      setShots(all);
      setReading(true);
      setMsg(null);
      const form = new FormData();
      all.forEach((s, i) =>
        form.append('images', {
          uri: s.uri,
          name: `capture-${i + 1}.jpg`,
          type: s.mime,
        } as unknown as Blob),
      );
      const r = await extractListingFromScreenshots(
        `${WEB_URL}/api/v1/listing-extract`,
        form,
        session?.access_token,
      );
      const entries = Object.entries(r.suggestions).filter(([, x]) => x != null);
      setV((s) => ({ ...s, ...Object.fromEntries(entries.map(([k, x]) => [k, String(x)])) }));
      setFromShot((f) => new Set([...f, ...entries.map(([k]) => k)]));
      setMsg(
        entries.length
          ? `${entries.length} information(s) lue(s) sur vos captures : vérifiez-les.`
          : 'Aucune information lisible : complétez à la main.',
      );
    } catch (e) {
      setMsg(errorMessage(e));
    } finally {
      setReading(false);
    }
  }

  const set = (k: string) => (t: string) => {
    setV((s) => ({ ...s, [k]: t }));
    setFromShot((f) => {
      const n = new Set(f);
      n.delete(k);
      return n;
    });
  };

  async function submit() {
    setMsg(null);
    const parsed = caseDraftSchema.safeParse(v);
    if (!parsed.success) return setErrors(fieldErrors(parsed.error));
    setErrors({});
    if (!supabase) return setMsg(errorMessage({ code: 'not_configured' }));
    const data = parsed.data as Record<string, unknown>;
    const comp = caseCompleteness(parsed.data);
    setSaving(true);
    try {
      let cid: string;
      if (id) {
        const changed = Object.keys(data).filter((k) => (v[k] ?? '') !== (initial[k] ?? ''));
        cid = await saveCase(supabase, {
          id,
          values: Object.fromEntries(changed.map((k) => [k, data[k] ?? null])),
        });
      } else {
        const vals = Object.fromEntries(Object.entries(data).filter(([, x]) => x != null));
        const sources: SaveCaseInput['sources'] = {};
        for (const k of Object.keys(vals) as CaseField[])
          if (fromShot.has(k))
            sources[k] = { source_type: 'document', source_ref: 'capture-annonce' };
        if (vals.source_url)
          sources.source_url = { source_type: 'user_input', source_ref: 'url-reference' };
        cid = await saveCase(supabase, {
          values: {
            ...vals,
            status: comp.missingRequired.length ? 'draft' : 'active',
            listing_adapter: vals.source_url ? 'url-reference' : 'user-supplied-data',
          },
          sources,
        });
        await Promise.allSettled(
          shots.map(async (s) =>
            uploadCasePhoto(supabase!, cid, await readFile(s.uri), s.mime, 'document'),
          ),
        );
      }
      router.replace(`/vehicle/${cid}`);
    } catch (e) {
      setMsg(errorMessage(e));
    } finally {
      setSaving(false);
    }
  }

  const header = (
    <Stack.Screen
      options={{
        headerShown: true,
        title: id ? 'Modifier le dossier' : 'Ajouter une annonce',
        headerStyle: { backgroundColor: colors.bg },
        headerTintColor: colors.text,
        headerBackTitle: 'Retour',
      }}
    />
  );
  if (!session)
    return (
      <Screen>
        {header}
        <EmptyState
          icon="account-lock-outline"
          title="Connectez-vous"
          description="Créez un compte gratuit pour enregistrer vos dossiers."
          action={<Button label="Se connecter" onPress={() => router.push('/login')} />}
        />
      </Screen>
    );

  const comp = caseCompleteness(caseDraftSchema.safeParse(v).data ?? {}, shots.length);
  const mark = (k: string) => (fromShot.has(k) ? ' · lu sur la capture' : '');

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.bg }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      {header}
      <Screen>
        {!id && (
          <View style={{ gap: spacing[3] }}>
            <TextInput
              value={paste}
              onChangeText={onPaste}
              multiline
              placeholder="Collez le lien ou le texte de l’annonce"
              placeholderTextColor={colors.textMuted}
              accessibilityLabel="Lien ou texte de l’annonce"
              style={{
                minHeight: 64,
                borderRadius: radius.md,
                borderWidth: 1,
                borderColor: colors.border,
                backgroundColor: colors.bgElevated,
                color: colors.text,
                padding: spacing[4],
                fontSize: fontSize.md,
                textAlignVertical: 'top',
              }}
            />
            {site && (
              <Muted style={{ fontSize: fontSize.sm }}>
                Lien {site} enregistré. Ajoutez des captures pour remplir le reste automatiquement.
              </Muted>
            )}
            <View style={{ flexDirection: 'row', gap: spacing[2] }}>
              <View style={{ flex: 1 }}>
                <Button
                  label="Mes dernières captures"
                  variant="dark"
                  disabled={shots.length >= MAX_SHOTS || reading}
                  onPress={() => setRecentOpen(true)}
                />
              </View>
              <Button
                label="Coller"
                variant="secondary"
                onPress={async () => {
                  const t = await Clipboard.getStringAsync();
                  if (t.trim()) onPaste(t);
                  else
                    setMsg('Le presse-papiers est vide : copiez le lien ou le texte de l’annonce.');
                }}
              />
            </View>
            <RecentShotsSheet
              open={recentOpen}
              max={MAX_SHOTS - shots.length}
              onClose={() => setRecentOpen(false)}
              onPick={(list) => {
                setRecentOpen(false);
                void addShots(list);
              }}
            />
            <ImportTile
              title={
                shots.length >= MAX_SHOTS
                  ? 'Maximum de captures atteint'
                  : 'Importer des captures de l’annonce'
              }
              hint="Photos, prix, caractéristiques : les infos visibles sont lues pour vous"
              icon="image-plus"
              onPress={() => addShots()}
              loading={reading}
              disabled={shots.length >= MAX_SHOTS}
            />
            {shots.length > 0 && (
              <View style={{ flexDirection: 'row', gap: spacing[2] }}>
                {shots.map((s, i) => (
                  <Image
                    key={s.uri}
                    source={{ uri: s.uri }}
                    accessibilityLabel={`Capture ${i + 1}`}
                    style={{ width: 60, height: 60, borderRadius: radius.sm }}
                  />
                ))}
              </View>
            )}
          </View>
        )}

        {msg && (
          <Text
            accessibilityRole="alert"
            style={{
              color: colors.text,
              backgroundColor: colors.surface,
              borderRadius: radius.md,
              padding: spacing[3],
            }}
          >
            {msg}
          </Text>
        )}

        <Text
          style={{
            color: colors.text,
            fontSize: fontSize.lg,
            fontWeight: '700',
            marginTop: spacing[2],
          }}
        >
          Vérifiez
        </Text>
        <Field
          label={`Marque${mark('make')}`}
          value={v.make ?? ''}
          onChangeText={set('make')}
          error={errors.make}
        />
        <Field
          label={`Modèle${mark('model')}`}
          value={v.model ?? ''}
          onChangeText={set('model')}
          error={errors.model}
        />
        <View style={{ flexDirection: 'row', gap: spacing[3] }}>
          <View style={{ flex: 1 }}>
            <Field
              label={`Année${mark('year')}`}
              value={v.year ?? ''}
              onChangeText={set('year')}
              keyboardType="number-pad"
              error={errors.year}
            />
          </View>
          <View style={{ flex: 1 }}>
            <Field
              label={`Km${mark('mileage_km')}`}
              value={v.mileage_km ?? ''}
              onChangeText={set('mileage_km')}
              keyboardType="number-pad"
              error={errors.mileage_km}
            />
          </View>
        </View>
        <Field
          label={`Prix (€)${mark('price_eur')}`}
          value={v.price_eur ?? ''}
          onChangeText={set('price_eur')}
          keyboardType="number-pad"
          error={errors.price_eur}
        />
        <Field
          label={`Motorisation / version${mark('engine')}`}
          value={v.engine ?? ''}
          onChangeText={set('engine')}
          placeholder="Vide si inconnue"
          error={errors.engine}
        />
        <Text style={{ color: colors.text, fontWeight: '500' }}>Carburant{mark('fuel')}</Text>
        <Chips
          value={v.fuel as FuelType}
          options={FUEL_TYPES}
          labels={FUEL_LABEL}
          onChange={set('fuel')}
        />
        <Text style={{ color: colors.text, fontWeight: '500' }}>Boîte{mark('gearbox')}</Text>
        <Chips
          value={v.gearbox as GearboxType}
          options={GEARBOX_TYPES}
          labels={GEARBOX_LABEL}
          onChange={set('gearbox')}
        />
        <Text style={{ color: colors.text, fontWeight: '500' }}>Vendeur{mark('seller_type')}</Text>
        <Chips
          value={v.seller_type as SellerType}
          options={SELLER_TYPES}
          labels={SELLER_LABEL}
          onChange={set('seller_type')}
        />

        <CompletenessBar c={comp} />
        <Button label={id ? 'Enregistrer' : 'Créer le dossier'} onPress={submit} loading={saving} />
        {!id && comp.missingRequired.length > 0 && (
          <Muted style={{ fontSize: fontSize.xs, textAlign: 'center' }}>
            Il manque :{' '}
            {comp.missingRequired.map((f) => CASE_FIELD_LABEL[f].toLowerCase()).join(', ')}. Le
            dossier sera enregistré en brouillon.
          </Muted>
        )}
      </Screen>
    </KeyboardAvoidingView>
  );
}
