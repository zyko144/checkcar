/** Modèles métier partagés CheckCar (enums, libellés FR, règles pures). */

export const APP_NAME = 'CheckCar';

/** Provenance d'une donnée (ADR-0008). `unknown` = jamais converti en indicateur positif. */
export const PROVENANCE = [
  'user_input',
  'document',
  'external_source',
  'ai_inference',
  'unknown',
] as const;
export type Provenance = (typeof PROVENANCE)[number];
export const PROVENANCE_LABEL: Record<Provenance, string> = {
  user_input: 'Saisi par vous',
  document: 'Issu d’un document',
  external_source: 'Source externe',
  ai_inference: 'Déduction IA',
  unknown: 'Inconnu / non vérifié',
};

export const ACCOUNT_TYPES = ['individual', 'professional'] as const;
export type AccountType = (typeof ACCOUNT_TYPES)[number];

export const ORG_ROLES = ['owner', 'admin', 'seller', 'viewer'] as const;
export type OrgRole = (typeof ORG_ROLES)[number];
export const ORG_ROLE_LABEL: Record<OrgRole, string> = {
  owner: 'Propriétaire',
  admin: 'Administrateur',
  seller: 'Vendeur',
  viewer: 'Lecteur',
};

export const PLATFORM_ROLES = ['editor', 'reviewer', 'support', 'admin'] as const;
export type PlatformRole = (typeof PLATFORM_ROLES)[number];

export const CASE_STATUS = ['draft', 'active', 'archived'] as const;
export type CaseStatus = (typeof CASE_STATUS)[number];

export const TRACKING_STATUS = [
  'watching',
  'visit_planned',
  'negotiating',
  'bought',
  'dropped',
] as const;
export type TrackingStatus = (typeof TRACKING_STATUS)[number];
export const TRACKING_STATUS_LABEL: Record<TrackingStatus, string> = {
  watching: 'À regarder',
  visit_planned: 'Visite prévue',
  negotiating: 'En négociation',
  bought: 'Acheté',
  dropped: 'Abandonné',
};

export const INSPECTION_RESULT = [
  'not_checked',
  'checked_ok',
  'issue_found',
  'not_verifiable',
] as const;
export type InspectionResult = (typeof INSPECTION_RESULT)[number];
export const INSPECTION_RESULT_LABEL: Record<InspectionResult, string> = {
  not_checked: 'À vérifier',
  checked_ok: 'Vérifié',
  issue_found: 'Anomalie constatée',
  not_verifiable: 'Non vérifiable',
};

export const KNOWLEDGE_STATUS = ['draft', 'in_review', 'published', 'archived'] as const;
export type KnowledgeStatus = (typeof KNOWLEDGE_STATUS)[number];

export const SEVERITY = ['low', 'medium', 'high'] as const;
export type Severity = (typeof SEVERITY)[number];

/** Actions soumises à permission dans une organisation (cf. security-and-privacy.md §3). */
export const ORG_ACTIONS = [
  'case.read',
  'case.create',
  'case.update',
  'case.delete',
  'case.analyze',
  'share.manage',
  'members.manage',
  'billing.manage',
  'org.delete',
] as const;
export type OrgAction = (typeof ORG_ACTIONS)[number];

type Rule = boolean | 'if_assigned';
const MATRIX: Record<OrgRole, Record<OrgAction, Rule>> = {
  owner: {
    'case.read': true,
    'case.create': true,
    'case.update': true,
    'case.delete': true,
    'case.analyze': true,
    'share.manage': true,
    'members.manage': true,
    'billing.manage': true,
    'org.delete': true,
  },
  admin: {
    'case.read': true,
    'case.create': true,
    'case.update': true,
    'case.delete': true,
    'case.analyze': true,
    'share.manage': true,
    'members.manage': true,
    'billing.manage': true,
    'org.delete': false,
  },
  seller: {
    'case.read': true,
    'case.create': true,
    'case.update': 'if_assigned',
    'case.delete': false,
    'case.analyze': 'if_assigned',
    'share.manage': 'if_assigned',
    'members.manage': false,
    'billing.manage': false,
    'org.delete': false,
  },
  viewer: {
    'case.read': true,
    'case.create': false,
    'case.update': false,
    'case.delete': false,
    'case.analyze': false,
    'share.manage': false,
    'members.manage': false,
    'billing.manage': false,
    'org.delete': false,
  },
};

/**
 * Règle de permission pure, miroir des policies RLS (la base reste l'autorité).
 * Utilisée pour l'affichage (boutons masqués) et dans les services serveur.
 */
export function canOrg(
  role: OrgRole,
  action: OrgAction,
  ctx: { isAssigned?: boolean } = {},
): boolean {
  const rule = MATRIX[role][action];
  return rule === 'if_assigned' ? ctx.isAssigned === true : rule;
}
