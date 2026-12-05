import { useCallback, useEffect, useState } from 'react';
import { Alert, Linking, Pressable, Text, TextInput, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { colors, fontSize, spacing } from '@checkcar/design-tokens';
import {
  deleteDocument,
  documentUrl,
  listDocuments,
  setFavoriteNote,
  uploadDocument,
  type VehicleDocument,
} from '@checkcar/api-client';
import {
  DOCUMENT_STATUS_LABEL,
  DOCUMENT_TYPE_LABEL,
  DOCUMENT_TYPES,
  errorMessage,
  type DocumentType,
  similarSearch,
  type CaseValues,
} from '@checkcar/domain';
import { Chips } from '@/cases';
import { pickCleanImages, readFile } from '@/images';
import { supabase, WEB_URL } from '@/supabase';
import { Button, Card, Muted } from '@/ui';

/** Message explicite hors ligne plutôt qu'une erreur technique. */
export const friendlyError = (e: unknown) =>
  /network request failed|failed to fetch|network/i.test(e instanceof Error ? e.message : String(e))
    ? errorMessage({ code: 'offline' })
    : errorMessage(e);

const MIME_BY_EXT: Record<string, string> = {
  pdf: 'application/pdf',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
};

/** Télécharge le rapport PDF avec la session (en-tête, jamais dans l'URL) puis ouvre la feuille de partage du téléphone. */
export async function shareReport(caseId: string, accessToken?: string) {
  const dir = new Directory(Paths.cache, 'reports');
  if (!dir.exists) dir.create({ intermediates: true });
  const file = await File.downloadFileAsync(
    `${WEB_URL}/api/v1/cases/${caseId}/report`,
    new File(dir, `checkcar-${caseId.slice(0, 8)}.pdf`),
    {
      headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {},
      idempotent: true,
    },
  );
  await Sharing.shareAsync(file.uri, {
    mimeType: 'application/pdf',
    dialogTitle: 'Rapport CheckCar',
    UTI: 'com.adobe.pdf',
  });
}

export function DocumentsCard({ caseId, canWrite }: { caseId: string; canWrite: boolean }) {
  const [docs, setDocs] = useState<VehicleDocument[] | null>(null);
  const [type, setType] = useState<DocumentType>('technical_inspection');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(() => {
    if (supabase)
      listDocuments(supabase, caseId)
        .then(setDocs)
        .catch((e) => setError(friendlyError(e)));
  }, [caseId]);
  useEffect(load, [load]);

  async function add(source: 'file' | 'photo') {
    if (!supabase) return;
    setError(null);
    try {
      let data: ArrayBuffer;
      let mime: string;
      let name: string;
      if (source === 'photo') {
        const [img] = await pickCleanImages(1, 2000);
        if (!img) return;
        setBusy(true);
        data = await readFile(img.uri);
        mime = 'image/jpeg';
        name = `${DOCUMENT_TYPE_LABEL[type]}.jpg`;
      } else {
        const r = await File.pickFileAsync({
          mimeTypes: ['application/pdf', 'image/jpeg', 'image/png'],
        });
        if (r.canceled) return;
        setBusy(true);
        const f = r.result;
        mime = MIME_BY_EXT[f.extension.replace('.', '').toLowerCase()] ?? '';
        data = await f.arrayBuffer();
        name = f.name;
      }
      await uploadDocument(supabase, caseId, data, { mime, fileName: name, type });
      load();
    } catch (e) {
      setError(friendlyError(e));
    } finally {
      setBusy(false);
    }
  }

  async function open(d: VehicleDocument) {
    if (!supabase) return;
    try {
      await Linking.openURL(await documentUrl(supabase, d.storage_path, 120));
    } catch (e) {
      setError(friendlyError(e));
    }
  }

  function remove(d: VehicleDocument) {
    Alert.alert('Supprimer le document ?', d.file_name, [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Supprimer',
        style: 'destructive',
        onPress: () =>
          supabase && deleteDocument(supabase, d).then(load, (e) => setError(friendlyError(e))),
      },
    ]);
  }

  return (
    <Card style={{ gap: spacing[3] }}>
      <Text style={{ color: colors.text, fontWeight: '600', fontSize: fontSize.lg }}>
        Documents
      </Text>
      <Muted style={{ fontSize: fontSize.sm }}>
        Stockés en privé. Un document ajouté n’est pas vérifié par CheckCar.
      </Muted>
      {docs === null && !error && <Muted>Chargement…</Muted>}
      {docs?.length === 0 && (
        <Muted style={{ fontSize: fontSize.sm }}>Aucun document pour l’instant.</Muted>
      )}
      {docs?.map((d) => (
        <Pressable
          key={d.id}
          accessibilityRole="button"
          accessibilityLabel={`Ouvrir ${d.file_name}`}
          onPress={() => open(d)}
          onLongPress={canWrite ? () => remove(d) : undefined}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: spacing[3],
            borderTopWidth: 1,
            borderTopColor: colors.border,
            paddingTop: spacing[3],
          }}
        >
          <MaterialCommunityIcons
            name={d.mime === 'application/pdf' ? 'file-pdf-box' : 'file-image'}
            size={26}
            color={colors.textMuted}
          />
          <View style={{ flex: 1 }}>
            <Text style={{ color: colors.text }} numberOfLines={1}>
              {d.file_name}
            </Text>
            <Muted style={{ fontSize: fontSize.xs }}>
              {DOCUMENT_TYPE_LABEL[d.document_type]} · {DOCUMENT_STATUS_LABEL[d.status]}
            </Muted>
          </View>
        </Pressable>
      ))}
      {error && <Text style={{ color: colors.danger }}>{error}</Text>}
      {canWrite && (
        <>
          <Chips
            value={type}
            onChange={(v) => v && setType(v)}
            options={DOCUMENT_TYPES}
            labels={DOCUMENT_TYPE_LABEL}
          />
          <View style={{ flexDirection: 'row', gap: spacing[2] }}>
            <View style={{ flex: 1 }}>
              <Button
                label="Fichier (PDF…)"
                variant="secondary"
                onPress={() => add('file')}
                loading={busy}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Button
                label="Depuis les photos"
                variant="secondary"
                onPress={() => add('photo')}
                disabled={busy}
              />
            </View>
          </View>
          {docs && docs.length > 0 && (
            <Muted style={{ fontSize: fontSize.xs }}>
              Appui long sur un document pour le supprimer.
            </Muted>
          )}
        </>
      )}
    </Card>
  );
}

/** Note personnelle sur un favori (visible par vous seul, jamais partagée). */
export function FavoriteNoteCard({ caseId, initial }: { caseId: string; initial: string | null }) {
  const [note, setNote] = useState(initial ?? '');
  const [saved, setSaved] = useState(initial ?? '');
  const [msg, setMsg] = useState<string | null>(null);
  return (
    <Card style={{ gap: spacing[2] }}>
      <Text style={{ color: colors.text, fontWeight: '600' }}>Ma note sur ce favori</Text>
      <Muted style={{ fontSize: fontSize.xs }}>
        Visible par vous seul, jamais incluse dans un partage.
      </Muted>
      <TextInput
        value={note}
        onChangeText={setNote}
        onEndEditing={async () => {
          if (!supabase || note.trim() === saved) return;
          try {
            await setFavoriteNote(supabase, caseId, note);
            setSaved(note.trim());
            setMsg('Note enregistrée');
          } catch (e) {
            setMsg(friendlyError(e));
          }
        }}
        multiline
        maxLength={1000}
        placeholder="Ex. rappeler samedi…"
        placeholderTextColor={colors.textMuted}
        accessibilityLabel="Ma note sur ce favori"
        style={{
          minHeight: 56,
          color: colors.text,
          borderWidth: 1,
          borderColor: colors.border,
          borderRadius: 8,
          padding: spacing[3],
        }}
      />
      {msg && <Muted style={{ fontSize: fontSize.xs }}>{msg}</Muted>}
    </Card>
  );
}

/** Liens de recherche pré-remplis vers les sites d'annonces + aperçu verrouillé de la future recherche IA. */
export function SimilarListingsCard({ values }: { values: CaseValues }) {
  const s = similarSearch(values);
  return (
    <>
      <Card style={{ gap: spacing[3] }}>
        <Text style={{ color: colors.text, fontWeight: '600', fontSize: fontSize.lg }}>
          Annonces similaires moins chères
        </Text>
        {!s ? (
          <Muted style={{ fontSize: fontSize.sm }}>
            Renseignez au moins la marque et le modèle.
          </Muted>
        ) : (
          <>
            <Muted style={{ fontSize: fontSize.sm }}>{s.criteria.join(' · ')}</Muted>
            {s.links.map((l) => (
              <Button
                key={l.site}
                label={`Ouvrir ${l.label}`}
                variant="secondary"
                onPress={() => Linking.openURL(l.url)}
              />
            ))}
            <Muted style={{ fontSize: fontSize.xs }}>
              Filtres à ajuster si besoin sur le site. Une annonce vous plaît ? Collez-la dans
              CheckCar puis comparez.
            </Muted>
          </>
        )}
      </Card>
      <View
        accessibilityState={{ disabled: true }}
        accessibilityLabel="Recherche automatique par l’IA : bientôt disponible"
      >
        <Card style={{ gap: spacing[2], opacity: 0.45 }}>
          <Text
            style={{
              color: colors.text,
              fontWeight: '600',
              fontSize: fontSize.lg,
              textDecorationLine: 'line-through',
            }}
          >
            ✨ Recherche automatique par l’IA
          </Text>
          <Text style={{ color: colors.textMuted, textDecorationLine: 'line-through' }}>
            L’IA trouve les véhicules équivalents moins chers et les classe.
          </Text>
          <View style={{ height: 28, borderRadius: 6, backgroundColor: colors.surfaceHover }} />
          <View style={{ height: 28, borderRadius: 6, backgroundColor: colors.surfaceHover }} />
        </Card>
        <View
          style={{
            position: 'absolute',
            top: 0,
            bottom: 0,
            left: 0,
            right: 0,
            alignItems: 'center',
            justifyContent: 'center',
            padding: spacing[4],
          }}
        >
          <Text style={{ color: colors.text, fontWeight: '700' }}>🔒 Bientôt</Text>
          <Text style={{ color: colors.text, textAlign: 'center', fontSize: fontSize.sm }}>
            Prévue plus tard, via des partenariats officiels.
          </Text>
        </View>
      </View>
    </>
  );
}
