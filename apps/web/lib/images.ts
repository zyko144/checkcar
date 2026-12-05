/**
 * Ré-encode une image en JPEG via canvas : supprime les métadonnées EXIF (position GPS, appareil)
 * et limite la taille. Utilisé avant tout envoi (photos de dossier, captures d'annonce).
 */
export async function sanitizeImage(file: Blob, maxSide = 2000, quality = 0.85): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return new Promise((res, rej) =>
    canvas.toBlob(
      (b) => (b ? res(b) : rej(Object.assign(new Error('photo_type'), { code: 'photo_type' }))),
      'image/jpeg',
      quality,
    ),
  );
}
