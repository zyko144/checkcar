/**
 * Inspection visuelle des photos par l'IA : uniquement des indices visibles « à vérifier ».
 * La sortie du modèle est filtrée : tout élément mal formé, hors bornes ou sans photo valide est ignoré.
 */
import { z } from 'zod';

export const PHOTO_INSPECTION_PROMPT_VERSION = 'photo-inspection@1';
export const INSPECTION_MAX_PHOTOS = 6;

export const DAMAGE_TYPES = [
  'rayure',
  'bosse',
  'choc',
  'rouille',
  'fissure',
  'peinture',
  'jante',
  'pneu',
  'interieur',
  'voyant',
  'fuite',
  'autre',
] as const;
export const DAMAGE_TYPE_LABEL: Record<(typeof DAMAGE_TYPES)[number], string> = {
  rayure: 'Rayure',
  bosse: 'Bosse',
  choc: 'Trace de choc',
  rouille: 'Corrosion',
  fissure: 'Fissure / vitrage',
  peinture: 'Différence de teinte',
  jante: 'Jante abîmée',
  pneu: 'Pneu',
  interieur: 'Usure intérieure',
  voyant: 'Voyant allumé',
  fuite: 'Trace de fuite',
  autre: 'Autre',
};
export const CONFIDENCE = ['faible', 'moyenne', 'elevee'] as const;
export const CONFIDENCE_LABEL: Record<(typeof CONFIDENCE)[number], string> = {
  faible: 'Faible',
  moyenne: 'Moyenne',
  elevee: 'Élevée',
};

const text = (max: number) => z.string().trim().min(1).max(max);
const damage = z.object({
  photo: z.number().int().min(1).max(INSPECTION_MAX_PHOTOS),
  type: z.enum(DAMAGE_TYPES).catch('autre'),
  zone: text(80),
  description: text(240),
  confidence: z.enum(CONFIDENCE).catch('faible'),
});
const equipment = z.object({
  name: text(80),
  photo: z.number().int().min(1).max(INSPECTION_MAX_PHOTOS),
});

export type PhotoInspection = {
  damages: z.infer<typeof damage>[];
  equipment_visible: z.infer<typeof equipment>[];
  declared_not_visible: string[];
  visible_not_declared: string[];
  photo_notes: string[];
};

const list = <T>(raw: unknown, schema: z.ZodType<T>, max: number, photos: number): T[] =>
  (Array.isArray(raw) ? raw : [])
    .map((x) => schema.safeParse(x))
    .flatMap((r) => (r.success ? [r.data] : []))
    .filter(
      (x) =>
        typeof x !== 'object' ||
        x === null ||
        !('photo' in x) ||
        (x as { photo: number }).photo <= photos,
    )
    .slice(0, max);
const strings = (raw: unknown, max: number) =>
  [
    ...new Set(
      (Array.isArray(raw) ? raw : [])
        .filter((x): x is string => typeof x === 'string')
        .map((s) => s.trim().slice(0, 80))
        .filter(Boolean),
    ),
  ].slice(0, max);

/** Ne garde que ce qui est bien formé et rattaché à une photo réellement envoyée. */
export function cleanPhotoInspection(
  raw: unknown,
  photoCount: number,
  declaredGiven: boolean,
): PhotoInspection {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  return {
    damages: list(r.damages, damage, 20, photoCount),
    equipment_visible: list(r.equipment_visible, equipment, 30, photoCount),
    // sans liste d'options fournie par l'utilisateur, aucune comparaison n'a de sens
    declared_not_visible: declaredGiven ? strings(r.declared_not_visible, 30) : [],
    visible_not_declared: declaredGiven ? strings(r.visible_not_declared, 30) : [],
    photo_notes: strings(r.photo_notes, 5),
  };
}
