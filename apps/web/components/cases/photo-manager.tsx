'use client';

import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import { ImagePlus, Trash2 } from 'lucide-react';
import { deleteCasePhoto, uploadCasePhoto, type CasePhoto } from '@checkcar/api-client';
import { errorMessage, PHOTO_KIND_LABEL, PHOTO_KINDS, type PhotoKind } from '@checkcar/domain';
import { getBrowserSupabase } from '@/lib/supabase/client';
import { Button } from '../ui/button';
import { Card, EmptyState } from '../ui/display';
import { useToast } from '../ui/toast';

const MAX_SIDE = 2000;

/** Ré-encode l'image en JPEG via canvas : retire les métadonnées EXIF (GPS, appareil) et limite la taille. */
async function sanitize(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return new Promise((res, rej) =>
    canvas.toBlob((b) => (b ? res(b) : rej(new Error('photo_type'))), 'image/jpeg', 0.85),
  );
}

export function PhotoManager({
  caseId,
  photos,
  urls,
  canWrite,
}: {
  caseId: string;
  photos: CasePhoto[];
  urls: Record<string, string>;
  canWrite: boolean;
}) {
  const router = useRouter();
  const toast = useToast();
  const input = useRef<HTMLInputElement>(null);
  const [kind, setKind] = useState<PhotoKind>('exterior');
  const [busy, setBusy] = useState(false);

  async function onFiles(files: FileList | null) {
    const sb = getBrowserSupabase();
    if (!sb || !files?.length) return;
    setBusy(true);
    let ok = 0;
    for (const f of Array.from(files).slice(0, 20)) {
      try {
        if (!f.type.startsWith('image/'))
          throw Object.assign(new Error('photo_type'), { code: 'photo_type' });
        await uploadCasePhoto(sb, caseId, await sanitize(f), 'image/jpeg', kind);
        ok++;
      } catch (e) {
        toast(`${f.name} : ${errorMessage(e)}`, 'danger');
      }
    }
    setBusy(false);
    if (input.current) input.current.value = '';
    if (ok) toast(`${ok} photo(s) ajoutée(s)`, 'success');
    router.refresh();
  }

  async function remove(p: CasePhoto) {
    const sb = getBrowserSupabase();
    if (!sb) return;
    try {
      await deleteCasePhoto(sb, p);
      router.refresh();
    } catch (e) {
      toast(errorMessage(e), 'danger');
    }
  }

  return (
    <Card>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-semibold">Photos ({photos.length})</h2>
        {canWrite && (
          <div className="flex items-center gap-2">
            <select
              aria-label="Type de photo"
              value={kind}
              onChange={(e) => setKind(e.target.value as PhotoKind)}
              className="h-9 rounded-md border border-border bg-bg-elevated px-2 text-sm"
            >
              {PHOTO_KINDS.map((k) => (
                <option key={k} value={k}>
                  {PHOTO_KIND_LABEL[k]}
                </option>
              ))}
            </select>
            <input
              ref={input}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/heic"
              multiple
              hidden
              onChange={(e) => onFiles(e.target.files)}
            />
            <Button size="sm" loading={busy} onClick={() => input.current?.click()}>
              <ImagePlus className="size-4" aria-hidden /> Ajouter
            </Button>
          </div>
        )}
      </div>
      {photos.length === 0 ? (
        <EmptyState
          icon={ImagePlus}
          title="Aucune photo"
          description="Ajoutez les photos de l’annonce ou prises pendant la visite. Elles restent privées."
        />
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {photos.map((p) => (
            <li
              key={p.id}
              className="group relative overflow-hidden rounded-md border border-border bg-bg-elevated"
            >
              {urls[p.storage_path] ? (
                // eslint-disable-next-line @next/next/no-img-element -- URL signée temporaire, non optimisable par next/image
                <img
                  src={urls[p.storage_path]}
                  alt={`Photo ${PHOTO_KIND_LABEL[p.kind].toLowerCase()}`}
                  className="aspect-[4/3] w-full object-cover"
                  loading="lazy"
                />
              ) : (
                <div className="grid aspect-[4/3] place-items-center text-xs text-muted">
                  Aperçu indisponible
                </div>
              )}
              <span className="absolute left-2 top-2 rounded bg-bg/80 px-1.5 py-0.5 text-xs">
                {PHOTO_KIND_LABEL[p.kind]}
              </span>
              {canWrite && (
                <button
                  onClick={() => remove(p)}
                  aria-label="Supprimer la photo"
                  className="absolute right-2 top-2 rounded bg-bg/80 p-1.5 text-danger opacity-100 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100"
                >
                  <Trash2 className="size-4" />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      <p className="mt-3 text-xs text-muted">
        Les métadonnées des photos (position GPS, appareil) sont supprimées avant l’envoi. JPEG, PNG
        ou WebP, 10 Mo max.
      </p>
    </Card>
  );
}
