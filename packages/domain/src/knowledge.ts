/** Base de connaissances : libellés et règles pures (phase 5). */
import type { KnowledgeStatus, Severity } from './index';

export const KNOWLEDGE_STATUS_LABEL: Record<KnowledgeStatus, string> = {
  draft: 'Brouillon',
  in_review: 'En relecture',
  published: 'Publiée',
  archived: 'Archivée',
};

export const SEVERITY_LABEL: Record<Severity, string> = {
  low: 'Gravité faible',
  medium: 'Gravité moyenne',
  high: 'Gravité élevée',
};

/** Une fiche dont la vérification date de plus de 18 mois doit être revalidée. */
export const REVALIDATE_AFTER_MONTHS = 18;
export function needsRevalidation(
  verifiedAt: string | null | undefined,
  now = new Date(),
): boolean {
  if (!verifiedAt) return true;
  const limit = new Date(now);
  limit.setMonth(limit.getMonth() - REVALIDATE_AFTER_MONTHS);
  return new Date(verifiedAt) < limit;
}

export type KnowledgeScope = {
  make: string;
  model?: string | null;
  generation?: string | null;
  engine?: string | null;
  engine_code?: string | null;
  year_from?: number | null;
  year_to?: number | null;
};

/** Libellé lisible d'une portée : « Peugeot 308 · EB2 · 2014–2022 ». */
export function scopeLabel(s: KnowledgeScope): string {
  const years = s.year_from || s.year_to ? `${s.year_from ?? '…'}–${s.year_to ?? '…'}` : null;
  return [[s.make, s.model, s.generation].filter(Boolean).join(' '), s.engine, s.engine_code, years]
    .filter(Boolean)
    .join(' · ');
}

/** Transitions autorisées dans le back-office (miroir de set_knowledge_status ; la base reste l'autorité). */
export const KNOWLEDGE_TRANSITIONS: Record<
  KnowledgeStatus,
  { to: KnowledgeStatus; label: string; role: 'editor' | 'reviewer' }[]
> = {
  draft: [{ to: 'in_review', label: 'Demander une relecture', role: 'editor' }],
  in_review: [
    { to: 'published', label: 'Publier', role: 'reviewer' },
    { to: 'draft', label: 'Renvoyer en brouillon', role: 'reviewer' },
  ],
  published: [
    { to: 'archived', label: 'Archiver', role: 'reviewer' },
    { to: 'draft', label: 'Dépublier pour modifier', role: 'editor' },
  ],
  archived: [{ to: 'draft', label: 'Rouvrir en brouillon', role: 'editor' }],
};
