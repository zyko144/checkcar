/** Modèles métier partagés Veyro (enums, libellés FR, règles pures). */

export const APP_NAME = 'Veyro';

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

/**
 * Messages d'erreur FR partagés web/mobile.
 * Clés = codes Supabase Auth (`error.code`) ou codes levés par nos fonctions SQL (`raise exception '<code>'`).
 */
export const ERROR_MESSAGES: Record<string, string> = {
  invalid_credentials: 'E-mail ou mot de passe incorrect.',
  email_not_confirmed:
    'Confirmez votre adresse e-mail avant de vous connecter (vérifiez vos spams).',
  user_already_exists: 'Un compte existe déjà avec cet e-mail.',
  email_exists: 'Un compte existe déjà avec cet e-mail.',
  weak_password: 'Mot de passe trop faible.',
  same_password: 'Le nouveau mot de passe doit être différent de l’ancien.',
  over_email_send_rate_limit: 'Trop de demandes. Réessayez dans quelques minutes.',
  over_request_rate_limit: 'Trop de demandes. Réessayez dans quelques minutes.',
  session_expired: 'Votre session a expiré. Reconnectez-vous.',
  not_authenticated: 'Vous devez être connecté.',
  forbidden: 'Vous n’avez pas les droits pour cette action.',
  invalid_role: 'Rôle non autorisé.',
  invitation_invalid: 'Cette invitation est invalide, expirée ou déjà utilisée.',
  invitation_email_mismatch: 'Cette invitation a été envoyée à une autre adresse e-mail.',
  last_owner: 'L’organisation doit garder au moins un propriétaire.',
  not_found: 'Élément introuvable.',
  network: 'Connexion impossible. Vérifiez votre réseau et réessayez.',
  not_configured: 'Le service d’authentification n’est pas encore configuré.',
  photo_type: 'Format de photo non accepté (JPEG, PNG ou WebP).',
  knowledge_not_publishable:
    'Publication impossible : ajoutez au moins une source qualifiée et une date de vérification.',
  knowledge_self_review: 'La relecture doit être faite par une autre personne que l’auteur.',
  knowledge_locked: 'Fiche publiée : dépubliez-la avant de la modifier.',
  invalid_transition: 'Action impossible dans l’état actuel de la fiche.',
  analysis_failed: 'L’analyse a échoué. Réessayez dans un instant.',
  document_type: 'Format non accepté : PDF, JPG ou PNG uniquement.',
  document_too_large: 'Document trop lourd (10 Mo maximum).',
  visit_completed: 'Cette visite est terminée. Rouvrez-la pour la modifier.',
  offline: 'Hors ligne : vérifiez votre connexion, la modification n’a pas été enregistrée.',
  no_photos:
    'Ajoutez d’abord des photos du véhicule (photos de l’annonce enregistrées, captures ou vos propres photos).',
  plan_limit_vehicles:
    'Limite de véhicules de votre offre atteinte. Archivez un dossier ou passez à l’offre supérieure.',
  plan_limit_members:
    'Limite de membres de votre offre atteinte. Passez à l’offre supérieure pour inviter plus de personnes.',
  plan_limit_analyses: 'Limite d’analyses du mois atteinte pour votre offre.',
  billing_not_configured: 'Le paiement en ligne n’est pas encore disponible.',
  billing_failed: 'Le service de paiement ne répond pas. Réessayez dans un instant.',
  plan_not_purchasable: 'Cette offre n’est pas encore disponible à l’achat.',
  invalid_plan: 'Offre invalide.',
  no_subscription: 'Aucun abonnement payant à gérer.',
  invalid_siret: 'SIRET invalide : vérifiez les 14 chiffres.',
  legal_locked:
    'Raison sociale et SIRET ne sont plus modifiables pendant ou après la vérification. Contactez le support.',
  verification_incomplete:
    'Complétez la raison sociale, le SIRET et l’adresse avant d’envoyer la demande.',
  kbis_required: 'Ajoutez un extrait Kbis de moins de 3 mois.',
  already_verified: 'Votre entreprise est déjà vérifiée.',
  reason_required: 'Indiquez le motif du refus.',
  not_pending: 'Cette demande a déjà été traitée.',
  org_not_verified:
    'Les offres Pro sont réservées aux entreprises vérifiées. Faites vérifier votre entreprise d’abord.',
  payments_disabled:
    'Les abonnements ne sont pas encore ouverts : Veyro est gratuit pendant la bêta.',
  account_suspended: 'Votre compte est suspendu. Contactez le support.',
  cannot_target_self: 'Action impossible sur votre propre compte.',
  last_admin: 'Impossible de retirer le dernier administrateur.',
  ticket_closed: 'Ce ticket est fermé. Ouvrez une nouvelle demande.',
  quota_exceeded: 'Limite d’analyses atteinte pour aujourd’hui. Réessayez demain.',
  analysis_in_progress: 'Une analyse est déjà en cours pour ce dossier.',
  analysis_not_configured: 'L’analyse n’est pas encore activée sur ce serveur.',
  ai_not_configured:
    'La lecture automatique des captures n’est pas encore activée. Remplissez les champs à la main.',
  ai_failed: 'La lecture des captures a échoué. Réessayez ou remplissez les champs à la main.',
  image_invalid: 'Captures invalides : 1 à 4 images JPEG, PNG ou WebP de 4 Mo maximum.',
  photo_too_large: 'Photo trop lourde (10 Mo maximum).',
  '23514': 'Une valeur est hors des limites autorisées.',
};

/** Traduit une erreur (Supabase, Postgres, réseau) en message lisible ; jamais de détail technique brut. */
export function errorMessage(err: unknown): string {
  const e = (err ?? {}) as { code?: string; message?: string; name?: string };
  if (e.code && ERROR_MESSAGES[e.code]) return ERROR_MESSAGES[e.code]!;
  const msg = e.message ?? '';
  const known = Object.keys(ERROR_MESSAGES).find((k) => msg === k || msg.startsWith(`${k}`));
  if (known) return ERROR_MESSAGES[known]!;
  if (/fetch|network|Failed to fetch/i.test(msg) || e.name === 'AuthRetryableFetchError')
    return ERROR_MESSAGES.network!;
  return 'Une erreur est survenue. Réessayez.';
}
export * from './vehicle';
export * from './knowledge';
export * from './analysis';
export * from './inspection';
export * from './compare';
export * from './similar';
export * from './negotiation';

export const formatPlanPrice = (cents: number | null | undefined) =>
  cents == null
    ? 'Sur devis'
    : cents === 0
      ? 'Gratuit'
      : `${(cents / 100).toLocaleString('fr-FR', { minimumFractionDigits: cents % 100 ? 2 : 0 })} €`;
export const SUBSCRIPTION_STATUS_LABEL: Record<string, string> = {
  trialing: 'Essai',
  active: 'Actif',
  past_due: 'Paiement en échec',
  canceled: 'Résilié',
  incomplete: 'En attente de paiement',
  unpaid: 'Impayé',
};

// ─── Vérification des comptes pro ───────────────────────────────────
export type OrgVerificationStatus = 'unverified' | 'pending' | 'verified' | 'rejected';
export const VERIFICATION_STATUS_LABEL: Record<OrgVerificationStatus, string> = {
  unverified: 'Non vérifiée',
  pending: 'Vérification en cours',
  verified: 'Professionnel vérifié',
  rejected: 'Vérification refusée',
};
/** Contrôle de clé SIRET (Luhn ; exception La Poste). Même règle qu'en base. */
export function siretValid(s: string): boolean {
  if (!/^\d{14}$/.test(s)) return false;
  if (s.startsWith('356000000')) return [...s].reduce((t, c) => t + Number(c), 0) % 5 === 0;
  return (
    [...s].reduce((t, c, i) => {
      let d = Number(c);
      if (i % 2 === 0) {
        d *= 2;
        if (d > 9) d -= 9;
      }
      return t + d;
    }, 0) %
      10 ===
    0
  );
}

export const TICKET_CATEGORY_LABEL: Record<string, string> = {
  account: 'Compte',
  analysis: 'Analyse',
  billing: 'Abonnement',
  pro: 'Espace Pro',
  bug: 'Problème technique',
  other: 'Autre',
};
export const TICKET_STATUS_LABEL: Record<string, string> = {
  open: 'Ouvert',
  waiting_user: 'Réponse reçue',
  resolved: 'Résolu',
  closed: 'Fermé',
};
export const REPORT_REASON_LABEL: Record<string, string> = {
  inaccurate: 'Information inexacte',
  fraud: 'Fraude / usurpation',
  inappropriate: 'Contenu inapproprié',
  privacy: 'Données personnelles',
  other: 'Autre',
};
export * from './histovec';
