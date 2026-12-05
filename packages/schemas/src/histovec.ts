import { z } from 'zod';

/** Informations relevées dans un rapport HistoVec partagé par le vendeur (saisies ou lues sur des captures, puis confirmées). */
const date = z.preprocess((v) => (v === '' ? null : v), z.iso.date().nullable().optional());
const int = (max: number) =>
  z.preprocess(
    (v) => (v === '' || v === undefined ? null : typeof v === 'string' ? Number(v) : v),
    z.number().int().min(0).max(max).nullable().optional(),
  );
const bool = z.preprocess(
  (v) => (v === '' || v === undefined ? null : v === 'true' ? true : v === 'false' ? false : v),
  z.boolean().nullable().optional(),
);

const mileageEntry = z.object({ date: z.iso.date(), km: z.number().int().min(0).max(2_000_000) });

export const CT_RESULTS = ['favorable', 'defavorable', 'contre_visite'] as const;

export const histovecSchema = z.object({
  report_date: date,
  first_registration_date: date,
  owners_count: int(50),
  fuel: z.preprocess((v) => (v === '' ? null : v), z.string().trim().max(40).nullable().optional()),
  claims_count: int(50),
  has_gage: bool,
  has_opposition: bool,
  stolen: bool,
  last_ct_date: date,
  last_ct_result: z.preprocess(
    (v) => (v === '' ? null : v),
    z.enum(CT_RESULTS).nullable().optional(),
  ),
  mileage_history: z.array(mileageEntry).max(40).optional().default([]),
});
export type Histovec = z.infer<typeof histovecSchema>;

/** Nettoie la sortie de l'IA : champ par champ, tout ce qui n'est pas valide devient « inconnu » (null). */
export function cleanHistovec(raw: unknown): Histovec {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const [k, s] of Object.entries(histovecSchema.shape)) {
    if (k === 'mileage_history') continue;
    const p = (s as z.ZodType).safeParse(r[k]);
    out[k] = p.success ? (p.data ?? null) : null;
  }
  const hist = Array.isArray(r.mileage_history) ? r.mileage_history : [];
  out.mileage_history = hist
    .map((h) => mileageEntry.safeParse(h))
    .filter((p) => p.success)
    .map((p) => p.data!)
    .slice(0, 40);
  return histovecSchema.parse(out);
}
