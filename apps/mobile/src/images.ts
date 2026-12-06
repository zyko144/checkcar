import * as ImagePicker from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

export type CleanImage = { uri: string; mime: 'image/jpeg' };

/**
 * Choisit des images dans la galerie puis les ré-encode en JPEG (redimensionnées) :
 * le ré-encodage supprime les métadonnées EXIF (position GPS, appareil) avant tout envoi.
 */
export async function pickCleanImages(limit: number, maxSide = 1600): Promise<CleanImage[]> {
  if (limit <= 0) return [];
  const res = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsMultipleSelection: true,
    selectionLimit: limit,
    quality: 1,
    exif: false,
  });
  if (res.canceled) return [];
  return cleanImages(res.assets.slice(0, limit), maxSide);
}

/** Ré-encode des images locales en JPEG redimensionné (EXIF supprimé). */
export async function cleanImages(
  list: { uri: string; width: number; height: number }[],
  maxSide = 1600,
) {
  const out: CleanImage[] = [];
  for (const a of list) {
    const ctx = ImageManipulator.manipulate(a.uri);
    if (Math.max(a.width, a.height) > maxSide)
      ctx.resize(a.width >= a.height ? { width: maxSide } : { height: maxSide });
    const img = await ctx.renderAsync();
    const saved = await img.saveAsync({ format: SaveFormat.JPEG, compress: 0.82 });
    out.push({ uri: saved.uri, mime: 'image/jpeg' as const });
  }
  return out;
}

/** Lit un fichier local en ArrayBuffer (envoi vers le stockage Supabase). */
export const readFile = async (uri: string) => (await fetch(uri)).arrayBuffer();

/** Prend une photo avec l'appareil, ré-encodée en JPEG (EXIF supprimé). `null` si annulé ou refusé. */
export async function takeCleanPhoto(maxSide = 1600): Promise<CleanImage | null> {
  const perm = await ImagePicker.requestCameraPermissionsAsync();
  if (!perm.granted) return null;
  const res = await ImagePicker.launchCameraAsync({
    mediaTypes: ['images'],
    quality: 1,
    exif: false,
  });
  if (res.canceled || !res.assets[0]) return null;
  const a = res.assets[0];
  const ctx = ImageManipulator.manipulate(a.uri);
  if (Math.max(a.width, a.height) > maxSide)
    ctx.resize(a.width >= a.height ? { width: maxSide } : { height: maxSide });
  const saved = await (
    await ctx.renderAsync()
  ).saveAsync({ format: SaveFormat.JPEG, compress: 0.82 });
  return { uri: saved.uri, mime: 'image/jpeg' };
}
