'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Check, CloudOff, Heart, Loader2, Trash2 } from 'lucide-react';
import {
  deleteCase,
  fieldProvenance,
  saveCase,
  setFavorite,
  type CaseDetail,
} from '@checkcar/api-client';
import {
  caseCompleteness,
  errorMessage,
  TRACKING_STATUS,
  TRACKING_STATUS_LABEL,
  type CaseField,
} from '@checkcar/domain';
import { caseDraftSchema, fieldErrors } from '@checkcar/schemas';
import { getBrowserSupabase } from '@/lib/supabase/client';
import { Button } from '../ui/button';
import { Badge, Card } from '../ui/display';
import { Select } from '../ui/form';
import { Modal } from '../ui/modal';
import { useToast } from '../ui/toast';
import { CaseFields, toFormValues, type FormValues } from './case-fields';
import { CompletenessMeter } from './bits';

type SaveState = 'idle' | 'saving' | 'saved' | 'error';

/** Fiche éditable : sauvegarde automatique des seuls champs modifiés (la provenance des autres reste intacte). */
export function CaseEditor({ detail, canDelete }: { detail: CaseDetail; canDelete: boolean }) {
  const router = useRouter();
  const toast = useToast();
  const { case: c, canWrite } = detail;
  const [values, setValues] = useState<FormValues>(() => ({
    ...toFormValues(c),
    __org: c.organization_id ? '1' : '',
  }));
  const saved = useRef<FormValues>(values);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [state, setState] = useState<SaveState>('idle');
  const [fav, setFav] = useState(detail.saved);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [sources, setSources] = useState(detail.sources);

  useEffect(() => {
    if (!canWrite) return;
    const changed = Object.keys(values).filter(
      (k) => k !== '__org' && values[k] !== saved.current[k],
    );
    if (!changed.length) return;
    const t = setTimeout(async () => {
      const parsed = caseDraftSchema.safeParse(values);
      if (!parsed.success) {
        setErrors(fieldErrors(parsed.error));
        return;
      }
      setErrors({});
      const sb = getBrowserSupabase();
      if (!sb) return;
      const patch = Object.fromEntries(
        changed.map((k) => [
          k,
          (parsed.data as Record<string, unknown>)[k] ??
            (k === 'tracking_status' ? values[k] : null),
        ]),
      );
      setState('saving');
      try {
        await saveCase(sb, { id: c.id, values: patch });
        saved.current = {
          ...saved.current,
          ...Object.fromEntries(changed.map((k) => [k, values[k]!])),
        };
        // une modification manuelle devient une saisie utilisateur
        setSources((s) => ({
          ...s,
          ...Object.fromEntries(
            changed.map((k) => [
              k,
              {
                source_type: 'user_input' as const,
                source_ref: null,
                updated_at: new Date().toISOString(),
              },
            ]),
          ),
        }));
        setState('saved');
      } catch (e) {
        setState('error');
        toast(errorMessage(e), 'danger');
      }
    }, 900);
    return () => clearTimeout(t);
  }, [values, canWrite, c.id, toast]);

  async function toggleFav() {
    const sb = getBrowserSupabase();
    if (!sb) return;
    setFav(!fav);
    try {
      await setFavorite(sb, c.id, !fav);
    } catch (e) {
      setFav(fav);
      toast(errorMessage(e), 'danger');
    }
  }

  async function remove() {
    const sb = getBrowserSupabase();
    if (!sb) return;
    try {
      await deleteCase(sb, c.id);
      toast('Dossier supprimé', 'success');
      router.replace('/vehicles');
      router.refresh();
    } catch (e) {
      toast(errorMessage(e), 'danger');
    }
  }

  const parsed = caseDraftSchema.safeParse(values).data ?? {};
  const comp = caseCompleteness(parsed, detail.photos.length);
  const provenance = (f: CaseField) =>
    fieldProvenance({ case: { ...c, ...parsed } as typeof c, sources }, f);

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
      <Card>
        <div className="mb-6 flex items-center justify-between gap-3">
          <h2 className="font-semibold">Informations du véhicule</h2>
          <span aria-live="polite" className="flex items-center gap-1.5 text-xs text-muted">
            {state === 'saving' && (
              <>
                <Loader2 className="size-3.5 animate-spin" aria-hidden /> Enregistrement…
              </>
            )}
            {state === 'saved' && (
              <>
                <Check className="size-3.5 text-success" aria-hidden /> Enregistré
              </>
            )}
            {state === 'error' && (
              <>
                <CloudOff className="size-3.5 text-danger" aria-hidden /> Non enregistré
              </>
            )}
          </span>
        </div>
        {!canWrite && (
          <p className="mb-6">
            <Badge tone="neutral">Lecture seule</Badge>{' '}
            <span className="text-sm text-muted">
              Vous n’avez pas les droits de modification sur ce dossier.
            </span>
          </p>
        )}
        <CaseFields
          values={values}
          onChange={(n, v) => setValues((s) => ({ ...s, [n]: v }))}
          errors={errors}
          provenance={provenance}
          disabled={!canWrite}
        />
      </Card>

      <aside className="space-y-4 lg:sticky lg:top-20 lg:self-start">
        <Card>
          <CompletenessMeter c={comp} />
        </Card>
        <Card className="space-y-4">
          <Select
            label="Suivi"
            value={values.tracking_status}
            disabled={!canWrite}
            onChange={(e) => setValues((s) => ({ ...s, tracking_status: e.target.value }))}
            options={TRACKING_STATUS.map((t) => ({ value: t, label: TRACKING_STATUS_LABEL[t] }))}
          />
          {c.status === 'draft' && canWrite && (
            <Button
              variant="secondary"
              className="w-full"
              disabled={comp.missingRequired.length > 0}
              title={
                comp.missingRequired.length
                  ? 'Complétez marque, modèle, année, kilométrage et prix'
                  : undefined
              }
              onClick={async () => {
                const sb = getBrowserSupabase();
                if (!sb) return;
                try {
                  await saveCase(sb, { id: c.id, values: { status: 'active' } });
                  toast('Dossier activé', 'success');
                  router.refresh();
                } catch (e) {
                  toast(errorMessage(e), 'danger');
                }
              }}
            >
              Valider le brouillon
            </Button>
          )}
          <Button variant="secondary" className="w-full" onClick={toggleFav} aria-pressed={fav}>
            <Heart className={fav ? 'size-4 fill-primary text-primary' : 'size-4'} aria-hidden />{' '}
            {fav ? 'Retirer des favoris' : 'Ajouter aux favoris'}
          </Button>
          {canDelete && (
            <Button variant="danger" className="w-full" onClick={() => setConfirmDelete(true)}>
              <Trash2 className="size-4" aria-hidden /> Supprimer le dossier
            </Button>
          )}
        </Card>
      </aside>

      <Modal
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        title="Supprimer ce dossier ?"
      >
        <p className="text-sm text-muted">
          Le dossier, ses photos et ses informations ne seront plus accessibles.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setConfirmDelete(false)}>
            Annuler
          </Button>
          <Button variant="danger" onClick={remove}>
            Supprimer
          </Button>
        </div>
      </Modal>
    </div>
  );
}
