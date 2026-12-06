import { useEffect, useState } from 'react';
import { ActivityIndicator, Image, Modal, Platform, Pressable, Text, View } from 'react-native';
import * as MediaLibrary from 'expo-media-library';
import { colors, fontSize, radius, spacing } from '@checkcar/design-tokens';
import { Button, Muted } from './ui';

type LibAsset = Awaited<ReturnType<typeof MediaLibrary.getAssetsAsync>>['assets'][number];

export type RecentShot = {
  id: string;
  uri: string;
  width: number;
  height: number;
  creationTime: number;
};

/** Dernières captures d'écran du téléphone (album « Screenshots » sur Android, sous-type « screenshot » sur iOS). */
async function loadRecent(limit = 12): Promise<RecentShot[] | 'denied'> {
  const perm = await MediaLibrary.requestPermissionsAsync(false, ['photo']);
  if (!perm.granted) return 'denied';
  let assets: LibAsset[] = [];
  if (Platform.OS === 'android') {
    const album =
      (await MediaLibrary.getAlbumAsync('Screenshots')) ??
      (await MediaLibrary.getAlbumAsync('Captures d’écran'));
    if (album)
      assets = (
        await MediaLibrary.getAssetsAsync({
          album,
          mediaType: 'photo',
          sortBy: [['creationTime', false]],
          first: limit,
        })
      ).assets;
  } else {
    const page = await MediaLibrary.getAssetsAsync({
      mediaType: 'photo',
      sortBy: [['creationTime', false]],
      first: 80,
    });
    assets = page.assets.filter((a) => a.mediaSubtypes?.includes('screenshot')).slice(0, limit);
  }
  const out: RecentShot[] = [];
  for (const a of assets) {
    // iOS : l'URI « ph:// » est convertie en fichier local lisible
    const uri =
      Platform.OS === 'ios' ? ((await MediaLibrary.getAssetInfoAsync(a)).localUri ?? a.uri) : a.uri;
    out.push({ id: a.id, uri, width: a.width, height: a.height, creationTime: a.creationTime });
  }
  return out;
}

/** Feuille « Mes dernières captures » : les plus récentes (moins de 30 min) sont présélectionnées, un geste pour importer. */
export function RecentShotsSheet({
  open,
  max,
  onClose,
  onPick,
}: {
  open: boolean;
  max: number;
  onClose: () => void;
  onPick: (s: RecentShot[]) => void;
}) {
  const [shots, setShots] = useState<RecentShot[] | 'denied' | null>(null);
  const [sel, setSel] = useState<Set<string>>(new Set());
  useEffect(() => {
    if (!open) return;
    setShots(null);
    loadRecent().then(
      (r) => {
        setShots(r);
        if (r !== 'denied')
          setSel(
            new Set(
              r
                .filter((s) => Date.now() - s.creationTime < 30 * 60_000)
                .slice(0, max)
                .map((s) => s.id),
            ),
          );
      },
      () => setShots('denied'),
    );
  }, [open, max]);

  const toggle = (id: string) =>
    setSel((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else if (n.size < max) n.add(id);
      return n;
    });

  return (
    <Modal visible={open} animationType="slide" transparent onRequestClose={onClose}>
      <View style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.6)' }}>
        <View
          style={{
            backgroundColor: colors.surface,
            borderTopLeftRadius: radius.xl,
            borderTopRightRadius: radius.xl,
            padding: spacing[5],
            gap: spacing[4],
            maxHeight: '85%',
          }}
        >
          <Text style={{ color: colors.text, fontSize: fontSize.lg, fontWeight: '700' }}>
            Mes dernières captures
          </Text>
          {shots === null ? (
            <ActivityIndicator color={colors.primary} />
          ) : shots === 'denied' ? (
            <Muted>
              Autorisez l’accès aux photos dans les réglages du téléphone, ou utilisez « Importer
              des captures ».
            </Muted>
          ) : shots.length === 0 ? (
            <Muted>
              Aucune capture d’écran récente. Faites des captures de l’annonce, puis revenez ici.
            </Muted>
          ) : (
            <>
              <Muted style={{ fontSize: fontSize.sm }}>
                Touchez pour choisir (jusqu’à {max}). Les plus récentes sont déjà cochées.
              </Muted>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2] }}>
                {shots.map((s) => {
                  const on = sel.has(s.id);
                  return (
                    <Pressable
                      key={s.id}
                      onPress={() => toggle(s.id)}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: on }}
                      accessibilityLabel={`Capture du ${new Date(s.creationTime).toLocaleString('fr-FR')}`}
                      style={{
                        width: '31%',
                        aspectRatio: 0.56,
                        borderRadius: radius.md,
                        overflow: 'hidden',
                        borderWidth: 2,
                        borderColor: on ? colors.primary : 'transparent',
                      }}
                    >
                      <Image source={{ uri: s.uri }} style={{ flex: 1, opacity: on ? 1 : 0.55 }} />
                      {on && (
                        <View
                          style={{
                            position: 'absolute',
                            top: 6,
                            right: 6,
                            backgroundColor: colors.primary,
                            borderRadius: 999,
                            width: 22,
                            height: 22,
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                        >
                          <Text style={{ color: '#fff', fontWeight: '700', fontSize: 12 }}>✓</Text>
                        </View>
                      )}
                    </Pressable>
                  );
                })}
              </View>
            </>
          )}
          <Button
            label={sel.size ? `Importer ${sel.size} capture${sel.size > 1 ? 's' : ''}` : 'Importer'}
            disabled={!sel.size || shots === 'denied' || !shots}
            onPress={() =>
              shots && shots !== 'denied' && onPick(shots.filter((s) => sel.has(s.id)))
            }
          />
          <Button label="Annuler" variant="secondary" onPress={onClose} />
        </View>
      </View>
    </Modal>
  );
}
