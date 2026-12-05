import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Linking,
  Pressable,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Stack, router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { colors, fontSize, spacing } from '@checkcar/design-tokens';
import {
  deleteCase,
  fieldProvenance,
  getCase,
  saveCase,
  setFavorite,
  knowledgeForCase,
  signedPhotoUrls,
  uploadCasePhoto,
  type CaseDetail,
} from '@checkcar/api-client';
import {
  CASE_FIELD_LABEL,
  CASE_FIELDS,
  caseCompleteness,
  caseTitle,
  errorMessage,
  formatCaseValue,
  formatKm,
  formatPrice,
  TRACKING_STATUS,
  TRACKING_STATUS_LABEL,
  type TrackingStatus,
} from '@checkcar/domain';
import { Chips, CompletenessBar, ProvenancePill } from '@/cases';
import { pickCleanImages, readFile } from '@/images';
import { WatchPointsCard } from '@/knowledge';
import { AnalysisCard } from '@/analysis';
import { PhotoInspectionCard } from '@/photo-inspection';
import {
  DocumentsCard,
  FavoriteNoteCard,
  friendlyError,
  shareReport,
  SimilarListingsCard,
} from '@/inspection';
import { useAuth } from '@/auth';
import { supabase } from '@/supabase';
import { Button, Card, EmptyState, H1, ImportTile, Muted, Screen } from '@/ui';

export default function VehicleScreen() {
  const { session } = useAuth();
  const [sharing, setSharing] = useState(false);
  const { id } = useLocalSearchParams<{ id: string }>();
  const [d, setD] = useState<CaseDetail | null | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [uploading, setUploading] = useState(false);
  const [watch, setWatch] = useState<Awaited<ReturnType<typeof knowledgeForCase>>>([]);

  const load = useCallback(() => {
    if (!supabase || !id) return;
    getCase(supabase, id)
      .then((x) => {
        setD(x);
        setError(null);
      })
      .catch((e) => setError(errorMessage(e)));
  }, [id]);
  useFocusEffect(load);
  useEffect(() => {
    if (supabase && d)
      knowledgeForCase(supabase, d.case.id)
        .then(setWatch)
        .catch(() => setWatch([]));
  }, [d]);
  useEffect(() => {
    if (supabase && d?.photos.length)
      signedPhotoUrls(
        supabase,
        d.photos.map((p) => p.storage_path),
      )
        .then(setUrls)
        .catch(() => {});
  }, [d]);

  async function addPhotos() {
    if (!supabase || !d) return;
    try {
      const picked = await pickCleanImages(10, 2000);
      if (!picked.length) return;
      setUploading(true);
      for (const p of picked)
        await uploadCasePhoto(supabase, d.case.id, await readFile(p.uri), p.mime, 'exterior');
      load();
    } catch (e) {
      Alert.alert('Photos', errorMessage(e));
    } finally {
      setUploading(false);
    }
  }

  const header = (
    <Stack.Screen
      options={{
        headerShown: true,
        title: 'Dossier',
        headerStyle: { backgroundColor: colors.bg },
        headerTintColor: colors.text,
        headerBackTitle: 'Retour',
      }}
    />
  );
  if (error)
    return (
      <Screen>
        {header}
        <EmptyState
          icon="wifi-off"
          title="Chargement impossible"
          description={error}
          action={<Button label="Réessayer" variant="secondary" onPress={load} />}
        />
      </Screen>
    );
  if (d === undefined)
    return (
      <Screen>
        {header}
        <ActivityIndicator color={colors.primary} />
      </Screen>
    );
  if (d === null)
    return (
      <Screen>
        {header}
        <EmptyState
          icon="file-hidden"
          title="Dossier introuvable"
          description="Il a été supprimé ou vous n’y avez pas accès."
        />
      </Screen>
    );

  const c = d.case;
  const comp = caseCompleteness(c, d.photos.length);

  async function act(fn: () => Promise<unknown>) {
    try {
      await fn();
      load();
    } catch (e) {
      Alert.alert('Erreur', errorMessage(e));
    }
  }

  return (
    <Screen>
      {header}
      <View style={{ gap: spacing[1] }}>
        <H1>{caseTitle(c)}</H1>
        <Text style={{ color: colors.text, fontSize: fontSize.xl, fontWeight: '700' }}>
          {formatPrice(c.price_eur)}
        </Text>
        <Muted>
          {formatKm(c.mileage_km)}
          {c.status === 'draft' ? ' · Brouillon' : ''}
          {c.organization_id ? ' · Dossier pro' : ''}
        </Muted>
        <Muted style={{ fontSize: fontSize.xs }}>
          À confirmer avant toute décision. CheckCar n’est pas une expertise mécanique.
        </Muted>
      </View>

      <Card style={{ gap: spacing[3] }}>
        <CompletenessBar c={comp} />
        <Muted style={{ fontSize: fontSize.xs }}>
          Mesure les informations renseignées, pas l’état du véhicule.
        </Muted>
      </Card>

      <View style={{ flexDirection: 'row', gap: spacing[2] }}>
        <View style={{ flex: 1 }}>
          <Button
            label={d.saved ? '♥ Favori' : '♡ Favori'}
            variant="secondary"
            onPress={() => act(() => setFavorite(supabase!, c.id, !d.saved))}
          />
        </View>
        {d.canWrite && (
          <View style={{ flex: 1 }}>
            <Button
              label="Modifier"
              onPress={() => router.push({ pathname: '/analyze', params: { id: c.id } })}
            />
          </View>
        )}
      </View>

      <View style={{ flexDirection: 'row', gap: spacing[2] }}>
        <View style={{ flex: 1 }}>
          <Button label="Visite" variant="dark" onPress={() => router.push(`/visit/${c.id}`)} />
        </View>
        {d.canWrite && (
          <View style={{ flex: 1 }}>
            <Button
              label="Partager"
              variant="secondary"
              onPress={() => router.push(`/share/${c.id}`)}
            />
          </View>
        )}
        <View style={{ flex: 1 }}>
          <Button
            label="Rapport PDF"
            variant="secondary"
            loading={sharing}
            onPress={async () => {
              setSharing(true);
              try {
                await shareReport(c.id, session?.access_token);
              } catch (e) {
                Alert.alert('Rapport indisponible', friendlyError(e));
              } finally {
                setSharing(false);
              }
            }}
          />
        </View>
      </View>

      <AnalysisCard caseId={c.id} canWrite={d.canWrite} />
      {d.canWrite && <PhotoInspectionCard caseId={c.id} photoCount={d.photos.length} />}
      <WatchPointsCard items={watch} engineKnown={!!c.engine} />
      <SimilarListingsCard values={c} />
      <DocumentsCard caseId={c.id} canWrite={d.canWrite} />
      {d.saved && <FavoriteNoteCard caseId={c.id} initial={d.favoriteNote} />}

      <Text style={{ color: colors.text, fontWeight: '600' }}>Suivi</Text>
      {d.canWrite ? (
        <Chips
          value={c.tracking_status}
          options={TRACKING_STATUS}
          labels={TRACKING_STATUS_LABEL}
          onChange={(t) =>
            t &&
            act(() =>
              saveCase(supabase!, { id: c.id, values: { tracking_status: t as TrackingStatus } }),
            )
          }
        />
      ) : (
        <Muted>{TRACKING_STATUS_LABEL[c.tracking_status]}</Muted>
      )}

      <Card style={{ gap: spacing[4] }}>
        {CASE_FIELDS.map((f) => (
          <View key={f} style={{ gap: 4 }}>
            <Text style={{ color: colors.textMuted, fontSize: fontSize.sm }}>
              {CASE_FIELD_LABEL[f]}
            </Text>
            {f === 'source_url' && c.source_url ? (
              <Pressable accessibilityRole="link" onPress={() => Linking.openURL(c.source_url!)}>
                <Text style={{ color: colors.primaryLight }} numberOfLines={1}>
                  Voir l’annonce <MaterialCommunityIcons name="open-in-new" size={14} />
                </Text>
              </Pressable>
            ) : (
              <Text
                style={{
                  color: c[f] == null ? colors.textMuted : colors.text,
                  fontSize: fontSize.md,
                }}
              >
                {formatCaseValue(f, c[f])}
              </Text>
            )}
            <ProvenancePill p={fieldProvenance(d, f)} />
          </View>
        ))}
      </Card>

      {c.private_notes ? (
        <Card>
          <Text style={{ color: colors.textMuted, fontSize: fontSize.sm, marginBottom: 4 }}>
            Notes privées
          </Text>
          <Text style={{ color: colors.text }}>{c.private_notes}</Text>
        </Card>
      ) : null}

      <View style={{ gap: spacing[3] }}>
        <Text style={{ color: colors.text, fontWeight: '600' }}>Photos ({d.photos.length})</Text>
        {d.photos.length > 0 && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: spacing[2] }}
          >
            {d.photos.map((p) =>
              urls[p.storage_path] ? (
                <Image
                  key={p.id}
                  source={{ uri: urls[p.storage_path] }}
                  accessibilityLabel="Photo du véhicule"
                  style={{ width: 120, height: 90, borderRadius: 8 }}
                />
              ) : (
                <View
                  key={p.id}
                  style={{
                    width: 120,
                    height: 90,
                    borderRadius: 8,
                    backgroundColor: colors.surface,
                  }}
                />
              ),
            )}
          </ScrollView>
        )}
        {d.canWrite && (
          <ImportTile
            title="Importer des photos du véhicule"
            hint="Depuis votre galerie"
            icon="image-plus"
            loading={uploading}
            onPress={addPhotos}
          />
        )}
        <Muted style={{ fontSize: fontSize.xs }}>
          Photos privées ; la position GPS et les infos de l’appareil sont retirées avant l’envoi.
        </Muted>
      </View>

      {d.canWrite && c.owner_id && (
        <Button
          label="Supprimer le dossier"
          variant="tertiary"
          onPress={() =>
            Alert.alert('Supprimer ce dossier ?', 'Il ne sera plus accessible.', [
              { text: 'Annuler', style: 'cancel' },
              {
                text: 'Supprimer',
                style: 'destructive',
                onPress: () => act(() => deleteCase(supabase!, c.id)).then(() => router.back()),
              },
            ])
          }
        />
      )}
    </Screen>
  );
}
