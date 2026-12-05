/** Phase 8 — comparateur et partage. Aucun gagnant artificiel : un classement n'existe que si toutes les données utiles sont connues. */
import type { DocumentType } from './inspection';

export const COMPARE_MIN = 2;
export const COMPARE_MAX = 4;
/** Documents attendus pour juger un dossier (leur absence est signalée, jamais interprétée). */
export const KEY_DOCUMENTS: DocumentType[] = [
  'technical_inspection',
  'invoice',
  'service_book',
  'histovec_shared',
];

export type CompareCriterion = 'price_eur' | 'mileage_km' | 'year' | 'completeness' | 'documents';
export const COMPARE_CRITERIA: {
  key: CompareCriterion;
  label: string;
  better: 'lower' | 'higher';
  unit?: string;
}[] = [
  { key: 'price_eur', label: 'Prix le plus bas', better: 'lower' },
  { key: 'mileage_km', label: 'Kilométrage le plus faible', better: 'lower' },
  { key: 'year', label: 'Année la plus récente', better: 'higher' },
  { key: 'completeness', label: 'Dossier le plus complet', better: 'higher' },
  { key: 'documents', label: 'Le plus de documents clés fournis', better: 'higher' },
];

export type CompareRow = {
  id: string;
  title: string;
  price_eur?: number | null;
  mileage_km?: number | null;
  year?: number | null;
  completeness: number;
  documentTypes: DocumentType[];
};

const valueOf = (r: CompareRow, c: CompareCriterion): number | null =>
  c === 'completeness'
    ? r.completeness
    : c === 'documents'
      ? KEY_DOCUMENTS.filter((d) => r.documentTypes.includes(d)).length
      : (r[c] ?? null);

/** Meilleur(s) dossier(s) par critère, uniquement parmi les valeurs connues. `null` si moins de 2 valeurs connues. */
export function bestByCriterion(rows: CompareRow[], c: CompareCriterion): string[] | null {
  const def = COMPARE_CRITERIA.find((x) => x.key === c)!;
  const known = rows
    .map((r) => ({ id: r.id, v: valueOf(r, c) }))
    .filter((x): x is { id: string; v: number } => x.v !== null);
  if (known.length < 2) return null;
  const best =
    def.better === 'lower'
      ? Math.min(...known.map((k) => k.v))
      : Math.max(...known.map((k) => k.v));
  const ids = known.filter((k) => k.v === best).map((k) => k.id);
  return ids.length === known.length ? [] : ids; // égalité générale : personne n'est « meilleur »
}

export type Ranking =
  | {
      status: 'unavailable';
      reason: string;
      missing: { id: string; title: string; criteria: CompareCriterion[] }[];
    }
  | {
      status: 'ok';
      weights: Partial<Record<CompareCriterion, number>>;
      scores: { id: string; title: string; score: number }[];
      limits: string[];
    };

/**
 * Classement personnalisé : score pondéré (0–100) après normalisation min–max par critère.
 * Refusé si un critère choisi est inconnu pour l'un des dossiers.
 */
export function rankCases(
  rows: CompareRow[],
  weights: Partial<Record<CompareCriterion, number>>,
): Ranking {
  const crit = (Object.keys(weights) as CompareCriterion[]).filter((c) => (weights[c] ?? 0) > 0);
  if (rows.length < COMPARE_MIN || !crit.length)
    return {
      status: 'unavailable',
      reason: 'Choisissez au moins un critère et deux véhicules.',
      missing: [],
    };
  const missing = rows
    .map((r) => ({
      id: r.id,
      title: r.title,
      criteria: crit.filter((c) => valueOf(r, c) === null),
    }))
    .filter((m) => m.criteria.length);
  if (missing.length)
    return {
      status: 'unavailable',
      reason: 'Données insuffisantes : pas de classement tant que ces informations sont inconnues.',
      missing,
    };
  const total = crit.reduce((s, c) => s + weights[c]!, 0);
  const scores = rows.map((r) => {
    let s = 0;
    for (const c of crit) {
      const vals = rows.map((x) => valueOf(x, c)!);
      const [min, max] = [Math.min(...vals), Math.max(...vals)];
      const better = COMPARE_CRITERIA.find((x) => x.key === c)!.better;
      const n =
        max === min
          ? 1
          : better === 'lower'
            ? (max - valueOf(r, c)!) / (max - min)
            : (valueOf(r, c)! - min) / (max - min);
      s += n * weights[c]!;
    }
    return { id: r.id, title: r.title, score: Math.round((s / total) * 100) };
  });
  return {
    status: 'ok',
    weights: Object.fromEntries(crit.map((c) => [c, weights[c]!])),
    scores: scores.sort((a, b) => b.score - a.score),
    limits: [
      'Score relatif aux seuls véhicules comparés et aux critères choisis : il ne mesure ni la fiabilité ni l’état mécanique.',
      'Les points de vigilance, l’historique et l’état constaté en visite ne sont pas inclus dans ce score.',
    ],
  };
}

// ─── Partage ──────────────────────────────────────────────────────────
export const SHARE_SECTIONS = ['vehicle', 'analysis', 'documents', 'visit'] as const;
export type ShareSection = (typeof SHARE_SECTIONS)[number];
export const SHARE_SECTION_LABEL: Record<ShareSection, string> = {
  vehicle: 'Caractéristiques, prix et kilométrage',
  analysis: 'Analyse et points de vigilance',
  documents: 'Liste des documents fournis (sans les fichiers)',
  visit: 'Observations de visite',
};
export const SHARE_DURATIONS = [1, 7, 30] as const;
