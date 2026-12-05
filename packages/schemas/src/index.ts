import { z } from 'zod';
import {
  ACCOUNT_TYPES,
  FUEL_TYPES,
  GEARBOX_TYPES,
  ORG_ROLES,
  PROVENANCE,
  SELLER_TYPES,
} from '@checkcar/domain';

/** Schémas Zod partagés web/mobile/serveur. Messages en français. */

export const emailSchema = z.string().trim().min(1, 'E-mail requis').email('E-mail invalide');

export const passwordSchema = z
  .string()
  .min(10, '10 caractères minimum')
  .max(128, '128 caractères maximum')
  .regex(/[A-Za-z]/, 'Au moins une lettre')
  .regex(/\d/, 'Au moins un chiffre');

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Mot de passe requis'),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const signupSchema = z
  .object({
    displayName: z.string().trim().min(2, '2 caractères minimum').max(60),
    email: emailSchema,
    password: passwordSchema,
    confirmPassword: z.string(),
    accountType: z.enum(ACCOUNT_TYPES),
    acceptTerms: z.literal(true, { error: 'Vous devez accepter les conditions' }),
  })
  .refine((d) => d.password === d.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Les mots de passe ne correspondent pas',
  });
export type SignupInput = z.infer<typeof signupSchema>;

export const forgotPasswordSchema = z.object({ email: emailSchema });

export const resetPasswordSchema = z
  .object({ password: passwordSchema, confirmPassword: z.string() })
  .refine((d) => d.password === d.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Les mots de passe ne correspondent pas',
  });

export const profileSchema = z.object({
  displayName: z.string().trim().min(2, '2 caractères minimum').max(60, '60 caractères maximum'),
  locale: z.enum(['fr', 'en']),
  accountType: z.enum(ACCOUNT_TYPES),
});
export type ProfileInput = z.infer<typeof profileSchema>;

export const organizationSchema = z.object({
  name: z.string().trim().min(2, '2 caractères minimum').max(80, '80 caractères maximum'),
});

/** Rôle `owner` exclu : la propriété se transfère, elle ne s'invite pas. */
export const invitationSchema = z.object({
  email: emailSchema,
  role: z.enum(ORG_ROLES).exclude(['owner']),
});

// ─── Dossier véhicule ───────────────────────────────────────────────
const optText = (max: number) =>
  z.preprocess(
    (v) => (typeof v === 'string' && v.trim() === '' ? null : v),
    z.string().trim().max(max, `${max} caractères maximum`).nullable().optional(),
  );
const optInt = (min: number, max: number, label: string) =>
  z.preprocess(
    (v) =>
      v === '' || v === undefined
        ? null
        : typeof v === 'string'
          ? Number(v.replace(/[\s.]/g, ''))
          : v,
    z
      .number({ error: `${label} invalide` })
      .int(`${label} invalide`)
      .min(min, `${label} : minimum ${min}`)
      .max(max, `${label} : maximum ${max.toLocaleString('fr-FR')}`)
      .nullable()
      .optional(),
  );
const optEnum = <T extends readonly [string, ...string[]]>(values: T) =>
  z.preprocess((v) => (v === '' ? null : v), z.enum(values).nullable().optional());
const thisYear = new Date().getFullYear();

/** Brouillon : tout est facultatif, les bornes sont vérifiées. */
export const caseDraftSchema = z.object({
  make: optText(40),
  model: optText(60),
  generation: optText(60),
  year: optInt(1950, thisYear + 1, 'Année'),
  first_registration_date: z.preprocess(
    (v) => (v === '' ? null : v),
    z.iso.date('Date invalide').nullable().optional(),
  ),
  trim: optText(80),
  engine: optText(80),
  fuel: optEnum(FUEL_TYPES),
  power_hp: optInt(1, 2000, 'Puissance'),
  gearbox: optEnum(GEARBOX_TYPES),
  mileage_km: optInt(0, 2_000_000, 'Kilométrage'),
  price_eur: optInt(0, 10_000_000, 'Prix'),
  seller_type: optEnum(SELLER_TYPES),
  approx_location: optText(80),
  source_url: z.preprocess(
    (v) => (typeof v === 'string' && v.trim() === '' ? null : v),
    z
      .string()
      .trim()
      .max(2000)
      .regex(/^https?:\/\//, 'Lien invalide (http:// ou https://)')
      .nullable()
      .optional(),
  ),
  private_notes: optText(5000),
});
export type CaseDraft = z.infer<typeof caseDraftSchema>;

/** Dossier actif : minimum du cahier (marque, modèle, année, kilométrage, prix). */
export const caseActiveSchema = caseDraftSchema.superRefine((d, ctx) => {
  const need: [keyof CaseDraft, string][] = [
    ['make', 'Marque requise'],
    ['model', 'Modèle requis'],
    ['year', 'Année requise'],
    ['mileage_km', 'Kilométrage requis'],
    ['price_eur', 'Prix requis'],
  ];
  for (const [k, message] of need)
    if (d[k] === null || d[k] === undefined) ctx.addIssue({ code: 'custom', path: [k], message });
});

/**
 * Sortie de la lecture des captures d'annonce par l'IA (validée strictement côté serveur).
 * Chaque champ est facultatif : l'IA ne renvoie que ce qui est lisible sur les captures.
 */
export const listingExtractionSchema = z
  .object({
    make: z.string().max(40).nullable(),
    model: z.string().max(60).nullable(),
    trim: z.string().max(80).nullable(),
    engine: z.string().max(80).nullable(),
    year: z
      .number()
      .int()
      .min(1950)
      .max(thisYear + 1)
      .nullable(),
    first_registration_date: z.iso.date().nullable(),
    fuel: z.enum(FUEL_TYPES).nullable(),
    gearbox: z.enum(GEARBOX_TYPES).nullable(),
    power_hp: z.number().int().min(1).max(2000).nullable(),
    mileage_km: z.number().int().min(0).max(2_000_000).nullable(),
    price_eur: z.number().int().min(0).max(10_000_000).nullable(),
    seller_type: z.enum(SELLER_TYPES).nullable(),
    approx_location: z.string().max(80).nullable(),
  })
  .strict();
export type ListingExtraction = z.infer<typeof listingExtractionSchema>;

/** Garde uniquement les champs valides et non nuls (un champ invalide est ignoré, pas corrigé). */
export function cleanExtraction(raw: unknown): Partial<ListingExtraction> {
  if (!raw || typeof raw !== 'object') return {};
  const out: Record<string, unknown> = {};
  const shape = listingExtractionSchema.shape as Record<string, z.ZodType>;
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (!(k in shape) || v === null || v === undefined || v === '') continue;
    const r = shape[k]!.safeParse(typeof v === 'string' ? v.trim() : v);
    if (r.success && r.data !== null) out[k] = r.data;
  }
  return out as Partial<ListingExtraction>;
}

// ─── Base de connaissances ──────────────────────────────────────────
const lines = z.preprocess(
  (v) => (typeof v === 'string' ? v.split('\n') : v),
  z
    .array(z.string().trim().max(300, '300 caractères maximum par ligne'))
    .transform((a) => a.filter(Boolean))
    .pipe(z.array(z.string()).max(20, '20 lignes maximum')),
);
const longText = z.string().trim().max(4000, '4000 caractères maximum').default('');
const isoDate = z.iso.date('Date invalide (AAAA-MM-JJ)');

export const knowledgeScopeSchema = z
  .object({
    make: z.string().trim().min(1, 'Marque requise').max(40),
    model: optText(60),
    generation: optText(60),
    engine: optText(80),
    engine_code: optText(40),
    fuel: optEnum(FUEL_TYPES),
    gearbox: optEnum(GEARBOX_TYPES),
    year_from: optInt(1950, thisYear + 1, 'Année de début'),
    year_to: optInt(1950, thisYear + 1, 'Année de fin'),
  })
  .refine((s) => !s.year_from || !s.year_to || s.year_from <= s.year_to, {
    path: ['year_to'],
    message: 'Fin avant le début',
  });

export const knowledgeSourceSchema = z.object({
  url: z
    .string()
    .trim()
    .regex(/^https?:\/\//, 'Lien invalide')
    .max(2000),
  publisher: z.string().trim().min(2, 'Éditeur requis').max(120),
  title: optText(300),
  published_at: z.preprocess((v) => (v === '' ? null : v), isoDate.nullable().optional()),
  checked_at: isoDate,
  qualified: z.boolean().default(false),
});

export const knowledgeItemSchema = z.object({
  title: z.string().trim().min(5, '5 caractères minimum').max(160),
  summary: longText,
  symptoms: longText,
  context: longText,
  consequences: longText,
  preventive: longText,
  questions: lines,
  checks: lines,
  severity: z.enum(['low', 'medium', 'high']),
  verified_at: z.preprocess((v) => (v === '' ? null : v), isoDate.nullable().optional()),
  ai_generated: z.boolean().default(false),
  scopes: z.array(knowledgeScopeSchema).min(1, 'Au moins une portée (marque)').max(30),
  sources: z.array(knowledgeSourceSchema).max(20),
});
export type KnowledgeItemInput = z.infer<typeof knowledgeItemSchema>;

export const provenanceSchema = z.enum(PROVENANCE);

/** Transforme une erreur Zod en `{ champ: message }` pour les formulaires. */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join('.') || '_form';
    out[key] ??= issue.message;
  }
  return out;
}
export * from './csv';
export * from './photo-inspection';
export * from './histovec';
