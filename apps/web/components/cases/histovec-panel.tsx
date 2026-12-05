'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  CheckCircle2,
  CircleHelp,
  Info,
  Plus,
  ScanText,
  Trash2,
  XCircle,
} from 'lucide-react';
import { deleteHistovec, saveHistovec, type CaseHistovec } from '@checkcar/api-client';
import {
  compareHistovec,
  errorMessage,
  type HistovecCaseValues,
  type HistovecData,
} from '@checkcar/domain';
import { histovecSchema } from '@checkcar/schemas';
import { getBrowserSupabase } from '@/lib/supabase/client';
import { cn } from '@/lib/cn';
import { Button } from '../ui/button';
import { Dropzone } from '../ui/dropzone';
import { Input, Select } from '../ui/form';
import { useToast } from '../ui/toast';

type Form = {
  report_date: string;
  first_registration_date: string;
  owners_count: string;
  fuel: string;
  claims_count: string;
  has_gage: string;
  has_opposition: string;
  stolen: string;
  last_ct_date: string;
  last_ct_result: string;
  mileage: { date: string; km: string }[];
};

const toForm = (d: HistovecData | null): Form => ({
  report_date: d?.report_date ?? '',
  first_registration_date: d?.first_registration_date ?? '',
  owners_count: d?.owners_count?.toString() ?? '',
  fuel: d?.fuel ?? '',
  claims_count: d?.claims_count?.toString() ?? '',
  has_gage: d?.has_gage == null ? '' : String(d.has_gage),
  has_opposition: d?.has_opposition == null ? '' : String(d.has_opposition),
  stolen: d?.stolen == null ? '' : String(d.stolen),
  last_ct_date: d?.last_ct_date ?? '',
  last_ct_result: d?.last_ct_result ?? '',
  mileage: (d?.mileage_history ?? []).map((m) => ({ date: m.date, km: String(m.km) })),
});

const YES_NO = [
  { value: '', label: 'Non relevé' },
  { value: 'false', label: 'Non' },
  { value: 'true', label: 'Oui' },
];
const CT = [
  { value: '', label: 'Non relevé' },
  { value: 'favorable', label: 'Favorable' },
  { value: 'contre_visite', label: 'Contre-visite' },
  { value: 'defavorable', label: 'Défavorable' },
];
const TONE = {
  ok: { icon: CheckCircle2, cls: 'text-success' },
  warning: { icon: AlertTriangle, cls: 'text-warning' },
  danger: { icon: XCircle, cls: 'text-danger' },
  unknown: { icon: CircleHelp, cls: 'text-muted' },
  info: { icon: Info, cls: 'text-primary-light' },
} as const;

/** Rapport HistoVec : saisie ou lecture de captures, confirmation, puis comparaison avec l'annonce. */
export function HistovecPanel({
  caseId,
  values,
  initial,
  canWrite,
}: {
  caseId: string;
  values: HistovecCaseValues;
  initial: CaseHistovec | null;
  canWrite: boolean;
}) {
  const router = useRouter();
  const toast = useToast();
  const [form, setForm] = useState<Form>(toForm(initial?.data as HistovecData | null));
  const [source, setSource] = useState<'user_input' | 'document_ai'>(
    initial?.source ?? 'user_input',
  );
  const [editing, setEditing] = useState(!initial && canWrite);
  const [busy, setBusy] = useState<string | null>(null);
  const saved = (initial?.data as HistovecData | undefined) ?? null;
  const checks = useMemo(() => (saved ? compareHistovec(values, saved) : []), [saved, values]);
  const set = (k: keyof Form, v: string) => setForm((f) => ({ ...f, [k]: v }));

  async function read(files: File[]) {
    setBusy('read');
    try {
      const fd = new FormData();
      files.slice(0, 4).forEach((f) => fd.append('images', f));
      const res = await fetch(`/api/v1/cases/${caseId}/histovec-extract`, {
        method: 'POST',
        body: fd,
      });
      const j = (await res.json().catch(() => ({}))) as { histovec?: HistovecData; error?: string };
      if (!res.ok || !j.histovec) throw new Error(j.error ?? 'ai_failed');
      setForm(toForm(j.histovec));
      setSource('document_ai');
      setEditing(true);
      toast('Captures lues : vérifiez chaque champ avant d’enregistrer.', 'success');
    } catch (e) {
      toast(errorMessage(e), 'danger');
    } finally {
      setBusy(null);
    }
  }

  async function save() {
    const sb = getBrowserSupabase();
    if (!sb) return;
    const parsed = histovecSchema.safeParse({
      ...form,
      mileage_history: form.mileage
        .filter((m) => m.date && m.km !== '')
        .map((m) => ({ date: m.date, km: Number(m.km) })),
    });
    if (!parsed.success) return toast('Une valeur est invalide (date ou nombre).', 'danger');
    setBusy('save');
    try {
      await saveHistovec(sb, caseId, parsed.data, source);
      setEditing(false);
      toast('Relevé HistoVec enregistré', 'success');
      router.refresh();
    } catch (e) {
      toast(errorMessage(e), 'danger');
    } finally {
      setBusy(null);
    }
  }

  async function remove() {
    const sb = getBrowserSupabase();
    if (!sb) return;
    setBusy('del');
    try {
      await deleteHistovec(sb, caseId);
      setForm(toForm(null));
      setEditing(true);
      router.refresh();
    } catch (e) {
      toast(errorMessage(e), 'danger');
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-6">
      <p className="text-sm leading-relaxed text-muted">
        HistoVec est le service officiel et gratuit d’historique des véhicules. Demandez au vendeur
        le lien de son rapport, ouvrez-le, puis importez des captures ou saisissez les informations
        : Veyro les compare avec l’annonce. Veyro ne consulte pas HistoVec lui-même.
      </p>

      {saved && !editing && (
        <section aria-label="Comparaison avec l’annonce" className="space-y-2">
          <ul className="divide-y divide-white/5 rounded-2xl border border-white/5 bg-surface/70">
            {checks.map((c) => {
              const t = TONE[c.status];
              return (
                <li key={c.key} className="flex gap-3 p-4">
                  <t.icon className={cn('mt-0.5 size-5 shrink-0', t.cls)} aria-hidden />
                  <div className="text-sm">
                    <p className="font-medium">{c.label}</p>
                    <p className="text-muted">{c.detail}</p>
                  </div>
                </li>
              );
            })}
          </ul>
          <p className="text-xs text-muted">
            Source :{' '}
            {source === 'document_ai'
              ? 'captures du rapport lues par l’IA puis confirmées'
              : 'saisie manuelle'}
            {saved.report_date
              ? ` · rapport du ${new Date(saved.report_date).toLocaleDateString('fr-FR')}`
              : ''}
            . Un rapport sans anomalie ne garantit pas l’état du véhicule.
          </p>
          {canWrite && (
            <div className="flex gap-2">
              <Button variant="secondary" onClick={() => setEditing(true)}>
                Modifier
              </Button>
              <Button variant="tertiary" loading={busy === 'del'} onClick={remove}>
                <Trash2 className="size-4" aria-hidden /> Supprimer le relevé
              </Button>
            </div>
          )}
        </section>
      )}

      {!saved && !canWrite && (
        <p className="text-sm text-muted">Aucun relevé HistoVec pour ce dossier.</p>
      )}

      {editing && canWrite && (
        <div className="space-y-5">
          <Dropzone
            title="Importer des captures du rapport HistoVec"
            hint="Jusqu’à 4 images. Elles ne sont pas conservées."
            accept="image/jpeg,image/png,image/webp"
            multiple
            busy={busy === 'read'}
            icon={ScanText}
            onFiles={read}
          />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Input
              label="Date du rapport"
              type="date"
              value={form.report_date}
              onChange={(e) => set('report_date', e.target.value)}
            />
            <Input
              label="1re immatriculation"
              type="date"
              value={form.first_registration_date}
              onChange={(e) => set('first_registration_date', e.target.value)}
            />
            <Input
              label="Nombre de titulaires"
              inputMode="numeric"
              value={form.owners_count}
              onChange={(e) => set('owners_count', e.target.value)}
            />
            <Input
              label="Énergie"
              value={form.fuel}
              onChange={(e) => set('fuel', e.target.value)}
              placeholder="ex. Gazole"
            />
            <Input
              label="Sinistres déclarés"
              inputMode="numeric"
              value={form.claims_count}
              onChange={(e) => set('claims_count', e.target.value)}
            />
            <Select
              label="Gage"
              value={form.has_gage}
              onChange={(e) => set('has_gage', e.target.value)}
              options={YES_NO}
            />
            <Select
              label="Opposition"
              value={form.has_opposition}
              onChange={(e) => set('has_opposition', e.target.value)}
              options={YES_NO}
            />
            <Select
              label="Signalé volé"
              value={form.stolen}
              onChange={(e) => set('stolen', e.target.value)}
              options={YES_NO}
            />
            <Input
              label="Dernier contrôle technique"
              type="date"
              value={form.last_ct_date}
              onChange={(e) => set('last_ct_date', e.target.value)}
            />
            <Select
              label="Résultat du contrôle"
              value={form.last_ct_result}
              onChange={(e) => set('last_ct_result', e.target.value)}
              options={CT}
            />
          </div>
          <fieldset className="space-y-2">
            <legend className="text-sm font-medium">
              Relevés de kilométrage (contrôles techniques)
            </legend>
            {form.mileage.map((m, i) => (
              <div key={i} className="flex flex-wrap items-end gap-2">
                <Input
                  label="Date"
                  type="date"
                  value={m.date}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      mileage: f.mileage.map((x, j) =>
                        j === i ? { ...x, date: e.target.value } : x,
                      ),
                    }))
                  }
                />
                <Input
                  label="Kilométrage"
                  inputMode="numeric"
                  value={m.km}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      mileage: f.mileage.map((x, j) =>
                        j === i ? { ...x, km: e.target.value } : x,
                      ),
                    }))
                  }
                />
                <Button
                  variant="tertiary"
                  aria-label="Retirer ce relevé"
                  onClick={() =>
                    setForm((f) => ({ ...f, mileage: f.mileage.filter((_, j) => j !== i) }))
                  }
                >
                  <Trash2 className="size-4" aria-hidden />
                </Button>
              </div>
            ))}
            <Button
              variant="secondary"
              size="sm"
              onClick={() =>
                setForm((f) => ({ ...f, mileage: [...f.mileage, { date: '', km: '' }] }))
              }
            >
              <Plus className="size-4" aria-hidden /> Ajouter un relevé
            </Button>
          </fieldset>
          {source === 'document_ai' && (
            <p className="text-xs text-warning">
              Valeurs lues par l’IA : vérifiez-les une par une avec le rapport avant d’enregistrer.
            </p>
          )}
          <div className="flex gap-2">
            <Button loading={busy === 'save'} onClick={save}>
              Enregistrer et comparer
            </Button>
            {saved && (
              <Button
                variant="secondary"
                onClick={() => (setForm(toForm(saved)), setEditing(false))}
              >
                Annuler
              </Button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
