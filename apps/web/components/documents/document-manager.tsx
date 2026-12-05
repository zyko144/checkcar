'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Download, FileText, Trash2, Upload } from 'lucide-react';
import {
  deleteDocument,
  documentUrl,
  uploadDocument,
  type VehicleDocument,
} from '@checkcar/api-client';
import {
  DOCUMENT_STATUS_LABEL,
  DOCUMENT_TYPE_LABEL,
  DOCUMENT_TYPES,
  errorMessage,
  type DocumentType,
} from '@checkcar/domain';
import { getBrowserSupabase } from '@/lib/supabase/client';
import { sanitizeImage } from '@/lib/images';
import { Button } from '../ui/button';
import { Dropzone } from '../ui/dropzone';
import { Badge, Card, EmptyState } from '../ui/display';
import { Input, Select } from '../ui/form';
import { useToast } from '../ui/toast';

const TYPE_OPTIONS = DOCUMENT_TYPES.map((t) => ({ value: t, label: DOCUMENT_TYPE_LABEL[t] }));
const size = (b: number) => (b > 1e6 ? `${(b / 1e6).toFixed(1)} Mo` : `${Math.ceil(b / 1e3)} Ko`);

export function DocumentManager({
  caseId,
  documents,
  canWrite,
}: {
  caseId: string;
  documents: VehicleDocument[];
  canWrite: boolean;
}) {
  const router = useRouter();
  const toast = useToast();
  const [file, setFile] = useState<File | null>(null);
  const [type, setType] = useState<DocumentType>('technical_inspection');
  const [date, setDate] = useState('');
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);

  async function upload(e: React.FormEvent) {
    e.preventDefault();
    const sb = getBrowserSupabase();
    if (!sb || !file) return;
    setBusy(true);
    try {
      // Images ré-encodées (métadonnées EXIF supprimées) ; PDF envoyés tels quels.
      const isImage = file.type.startsWith('image/');
      const body = isImage ? await sanitizeImage(file) : file;
      await uploadDocument(sb, caseId, body, {
        mime: isImage ? 'image/jpeg' : file.type,
        fileName: isImage ? file.name.replace(/\.\w+$/, '.jpg') : file.name,
        type,
        date: date || null,
        comment,
      });
      toast('Document ajouté', 'success');
      setFile(null);
      setComment('');
      setDate('');
      router.refresh();
    } catch (err) {
      toast(errorMessage(err), 'danger');
    } finally {
      setBusy(false);
    }
  }

  async function open(d: VehicleDocument) {
    const sb = getBrowserSupabase();
    if (!sb) return;
    try {
      window.open(await documentUrl(sb, d.storage_path, 120, d.file_name), '_blank', 'noopener');
    } catch (err) {
      toast(errorMessage(err), 'danger');
    }
  }

  async function remove(d: VehicleDocument) {
    const sb = getBrowserSupabase();
    if (!sb || !confirm(`Supprimer « ${d.file_name} » ?`)) return;
    try {
      await deleteDocument(sb, d);
      router.refresh();
    } catch (err) {
      toast(errorMessage(err), 'danger');
    }
  }

  return (
    <Card className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold">Documents</h2>
        <p className="text-sm text-muted">
          Contrôle technique, factures, carnet, HistoVec partagé par le vendeur… Stockés en privé.
          Un document ajouté n’est pas vérifié par CheckCar.
        </p>
      </div>
      {documents.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="Aucun document"
          description="Ajoutez les documents fournis par le vendeur pour les retrouver lors de la visite et dans le rapport."
        />
      ) : (
        <ul className="divide-y divide-border">
          {documents.map((d) => (
            <li key={d.id} className="flex flex-wrap items-center gap-3 py-3">
              <FileText className="size-5 shrink-0 text-muted" aria-hidden />
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{d.file_name}</p>
                <p className="text-xs text-muted">
                  {DOCUMENT_TYPE_LABEL[d.document_type]}
                  {d.document_date &&
                    ` · ${new Date(d.document_date).toLocaleDateString('fr-FR')}`}{' '}
                  · {size(d.size_bytes)}
                  {d.comment && ` · ${d.comment}`}
                </p>
              </div>
              <Badge tone={d.status === 'failed' ? 'danger' : 'neutral'}>
                {DOCUMENT_STATUS_LABEL[d.status]}
              </Badge>
              <Button
                variant="tertiary"
                size="sm"
                onClick={() => open(d)}
                aria-label={`Télécharger ${d.file_name}`}
              >
                <Download className="size-4" aria-hidden />
              </Button>
              {canWrite && (
                <Button
                  variant="tertiary"
                  size="sm"
                  onClick={() => remove(d)}
                  aria-label={`Supprimer ${d.file_name}`}
                >
                  <Trash2 className="size-4" aria-hidden />
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
      {canWrite && (
        <form
          onSubmit={upload}
          className="grid gap-3 rounded-md border border-border p-3 sm:grid-cols-2"
        >
          <div className="sm:col-span-2">
            <Dropzone
              title={file ? file.name : 'Importer un document'}
              hint="Contrôle technique, facture, carnet, HistoVec partagé… PDF, JPG ou PNG, 10 Mo maximum."
              accept="application/pdf,image/jpeg,image/png"
              icon={FileText}
              onFiles={(f) => setFile(f[0] ?? null)}
            />
          </div>
          <Select
            label="Catégorie"
            options={TYPE_OPTIONS}
            value={type}
            onChange={(e) => setType(e.target.value as DocumentType)}
          />
          <Input
            label="Date du document"
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
          <Input
            label="Commentaire"
            maxLength={1000}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
          />
          <div className="sm:col-span-2">
            <Button type="submit" variant="dark" loading={busy} disabled={!file}>
              <Upload className="size-4" aria-hidden /> Ajouter le document
            </Button>
          </div>
        </form>
      )}
    </Card>
  );
}
