'use client';

import {
  FUEL_LABEL,
  FUEL_TYPES,
  GEARBOX_LABEL,
  GEARBOX_TYPES,
  SELLER_LABEL,
  SELLER_TYPES,
  type CaseField,
  type Provenance,
} from '@checkcar/domain';
import { Input, Select } from '../ui/form';
import { ProvenanceBadge } from './bits';

export type FormValues = Record<string, string>;

const opts = <T extends string>(values: readonly T[], labels: Record<T, string>) => [
  { value: '', label: 'À confirmer' },
  ...values.map((v) => ({ value: v, label: labels[v] })),
];

const SECTIONS: {
  title: string;
  fields: {
    name: CaseField | 'private_notes';
    label: string;
    type?: string;
    inputMode?: 'numeric';
    hint?: string;
    options?: { value: string; label: string }[];
  }[];
}[] = [
  {
    title: 'Identification',
    fields: [
      { name: 'make', label: 'Marque' },
      { name: 'model', label: 'Modèle' },
      { name: 'generation', label: 'Génération', hint: 'Ex. « III (2017-2021) » si connue' },
      { name: 'year', label: 'Année', inputMode: 'numeric' },
      { name: 'first_registration_date', label: 'Première mise en circulation', type: 'date' },
      { name: 'trim', label: 'Finition' },
    ],
  },
  {
    title: 'Motorisation',
    fields: [
      {
        name: 'engine',
        label: 'Motorisation / version',
        hint: 'Laissez vide si inconnue : « version à confirmer »',
      },
      { name: 'fuel', label: 'Carburant', options: opts(FUEL_TYPES, FUEL_LABEL) },
      { name: 'power_hp', label: 'Puissance (ch)', inputMode: 'numeric' },
      { name: 'gearbox', label: 'Boîte de vitesses', options: opts(GEARBOX_TYPES, GEARBOX_LABEL) },
    ],
  },
  {
    title: 'Annonce',
    fields: [
      { name: 'mileage_km', label: 'Kilométrage (km)', inputMode: 'numeric' },
      { name: 'price_eur', label: 'Prix demandé (€)', inputMode: 'numeric' },
      { name: 'seller_type', label: 'Type de vendeur', options: opts(SELLER_TYPES, SELLER_LABEL) },
      {
        name: 'approx_location',
        label: 'Localisation approximative',
        hint: 'Facultatif — ville ou département',
      },
      { name: 'source_url', label: 'Lien de l’annonce', type: 'url' },
    ],
  },
];

/** Champs du dossier, avec badge de provenance par champ. Contrôlé par le parent. */
export function CaseFields({
  values,
  onChange,
  errors,
  provenance,
  highlight,
  disabled,
}: {
  values: FormValues;
  onChange: (name: string, value: string) => void;
  errors: Record<string, string>;
  provenance?: (field: CaseField) => Provenance;
  highlight?: Set<string>;
  disabled?: boolean;
}) {
  return (
    <div className="space-y-8">
      {SECTIONS.map((s) => (
        <fieldset key={s.title} disabled={disabled} className="space-y-4">
          <legend className="mb-1 text-sm font-semibold uppercase tracking-wide text-muted">
            {s.title}
          </legend>
          <div className="grid gap-4 sm:grid-cols-2">
            {s.fields.map((f) => {
              const common = {
                name: f.name,
                label: f.label,
                value: values[f.name] ?? '',
                error: errors[f.name],
                onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
                  onChange(f.name, e.target.value),
              };
              return (
                <div
                  key={f.name}
                  className={
                    highlight?.has(f.name)
                      ? 'rounded-md ring-1 ring-warning/60 ring-offset-4 ring-offset-surface'
                      : undefined
                  }
                >
                  {f.options ? (
                    <Select {...common} options={f.options} />
                  ) : (
                    <Input
                      {...common}
                      type={f.type ?? 'text'}
                      inputMode={f.inputMode}
                      hint={highlight?.has(f.name) ? 'Détecté dans votre texte — vérifiez' : f.hint}
                    />
                  )}
                  {provenance && f.name !== 'private_notes' && (
                    <div className="mt-1.5">
                      <ProvenanceBadge p={provenance(f.name as CaseField)} />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </fieldset>
      ))}
      <fieldset disabled={disabled}>
        <label className="block space-y-1.5">
          <span className="text-sm font-medium">Notes privées</span>
          <textarea
            value={values.private_notes ?? ''}
            onChange={(e) => onChange('private_notes', e.target.value)}
            rows={4}
            maxLength={5000}
            className="w-full rounded-md border border-border bg-bg-elevated px-3 py-2 text-sm focus:border-primary focus:outline-none"
            placeholder="Impressions, questions à poser au vendeur…"
          />
          <span className="text-xs text-muted">
            Visibles par vous {values.__org ? 'et votre équipe' : 'uniquement'} ; jamais incluses
            dans un partage.
          </span>
        </label>
      </fieldset>
    </div>
  );
}

/** Convertit les valeurs du dossier en valeurs de formulaire (chaînes). */
export function toFormValues(c: Record<string, unknown>): FormValues {
  const out: FormValues = {};
  for (const [k, v] of Object.entries(c)) out[k] = v === null || v === undefined ? '' : String(v);
  return out;
}
