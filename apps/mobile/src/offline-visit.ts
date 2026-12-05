import { Directory, File, Paths } from 'expo-file-system';
import { setVisitItem, uploadVisitPhoto } from '@checkcar/api-client';
import type { VisitItemStatus } from '@checkcar/domain';
import { readFile } from './images';
import { supabase } from './supabase';
import { isNetworkError, mergeOp, type QueuedVisitOp } from './visit-queue';

const dir = new Directory(Paths.document, 'visit-offline');
const file = new File(dir, 'queue.json');

function read(): QueuedVisitOp[] {
  try {
    return file.exists ? (JSON.parse(file.textSync()) as QueuedVisitOp[]) : [];
  } catch {
    return [];
  }
}
function write(q: QueuedVisitOp[]) {
  if (!dir.exists) dir.create({ intermediates: true });
  if (!file.exists) file.create();
  file.write(JSON.stringify(q));
}

export const pendingCount = (caseId?: string) =>
  read().filter((q) => !caseId || q.caseId === caseId).length;
export const pendingPhotos = () =>
  new Set(
    read()
      .filter((q) => q.localPhoto)
      .map((q) => q.itemId),
  );

export function enqueue(op: QueuedVisitOp) {
  write(mergeOp(read(), op));
}

/** Copie une photo (souvent en cache, effaçable) dans le stockage de l'app pour l'envoyer plus tard. */
export function keepPhoto(uri: string) {
  if (!dir.exists) dir.create({ intermediates: true });
  const dest = new File(dir, `${Date.now()}.jpg`);
  new File(uri).copy(dest);
  return dest.uri;
}

let flushing = false;
/** Envoie la file dans l'ordre ; s'arrête à la première erreur réseau. Renvoie le nombre d'opérations restantes. */
export async function flushQueue() {
  if (flushing || !supabase) return pendingCount();
  flushing = true;
  try {
    for (const op of read()) {
      try {
        let photoPath = op.photoPath;
        if (op.localPhoto) {
          photoPath = await uploadVisitPhoto(supabase, op.caseId, await readFile(op.localPhoto));
          try {
            new File(op.localPhoto).delete();
          } catch {
            // fichier déjà absent : rien à nettoyer
          }
        }
        await setVisitItem(supabase, op.itemId, op.status as VisitItemStatus, op.note, photoPath);
        write(read().filter((q) => !(q.itemId === op.itemId && q.at === op.at)));
      } catch (e) {
        if (isNetworkError(e)) break;
        // refus du serveur (visite supprimée, droits) : l'opération est abandonnée pour ne pas bloquer la file
        write(read().filter((q) => !(q.itemId === op.itemId && q.at === op.at)));
      }
    }
  } finally {
    flushing = false;
  }
  return pendingCount();
}
