/** Phase 7 — documents et visite (checklist). */
export const DOCUMENT_TYPES = [
  'histovec_shared',
  'technical_inspection',
  'invoice',
  'service_book',
  'admin_certificate',
  'quote',
  'expert_report',
  'photo',
] as const;
export type DocumentType = (typeof DOCUMENT_TYPES)[number];
export const DOCUMENT_TYPE_LABEL: Record<DocumentType, string> = {
  histovec_shared: 'Rapport HistoVec (partagé par le vendeur)',
  technical_inspection: 'Contrôle technique',
  invoice: 'Facture',
  service_book: 'Carnet d’entretien',
  admin_certificate: 'Certificat administratif',
  quote: 'Devis',
  expert_report: 'Rapport d’expertise',
  photo: 'Photo',
};
export const DOCUMENT_MIME = ['application/pdf', 'image/jpeg', 'image/png'] as const;
export const MAX_DOCUMENT_BYTES = 10 * 1024 * 1024;
export type DocumentStatus = 'uploaded' | 'processing' | 'extracted' | 'failed';
export const DOCUMENT_STATUS_LABEL: Record<DocumentStatus, string> = {
  uploaded: 'Fourni (non vérifié)',
  processing: 'Lecture en cours',
  extracted: 'Lu, à confirmer',
  failed: 'Lecture impossible',
};

export const VISIT_STATUSES = [
  'not_checked',
  'checked_ok',
  'issue_found',
  'not_verifiable',
] as const;
export type VisitItemStatus = (typeof VISIT_STATUSES)[number];
export const VISIT_STATUS_LABEL: Record<VisitItemStatus, string> = {
  not_checked: 'Non vérifié',
  checked_ok: 'RAS',
  issue_found: 'Problème',
  not_verifiable: 'Impossible à vérifier',
};

export const VISIT_TEMPLATE_VERSION = 'visit@1';
export type VisitTemplateItem = {
  key: string;
  step: string;
  label: string;
  critical?: boolean;
  source_ref?: string;
};

/** Étapes courtes, dans l'ordre d'une visite. Ce n'est pas un contrôle technique réglementaire. */
export const VISIT_TEMPLATE: VisitTemplateItem[] = [
  {
    key: 'doc_vin',
    step: 'Documents',
    label: 'Le VIN du véhicule correspond à la carte grise',
    critical: true,
  },
  { key: 'doc_owner', step: 'Documents', label: 'Le nom sur la carte grise correspond au vendeur' },
  { key: 'doc_ct', step: 'Documents', label: 'Contrôle technique de moins de 6 mois présenté' },
  { key: 'doc_invoices', step: 'Documents', label: 'Factures d’entretien présentées' },
  {
    key: 'ext_body',
    step: 'Extérieur',
    label: 'Carrosserie : alignement, teinte, rayures, bosses',
  },
  {
    key: 'ext_rust',
    step: 'Extérieur',
    label: 'Absence de corrosion (bas de caisse, passages de roue)',
  },
  { key: 'ext_tyres', step: 'Extérieur', label: 'Pneus : usure régulière et marques identiques' },
  { key: 'ext_glass', step: 'Extérieur', label: 'Pare-brise et optiques sans fissure' },
  { key: 'ext_leaks', step: 'Extérieur', label: 'Aucune fuite sous le véhicule', critical: true },
  {
    key: 'int_lights',
    step: 'Intérieur',
    label: 'Aucun voyant allumé après démarrage',
    critical: true,
  },
  {
    key: 'int_mileage',
    step: 'Intérieur',
    label: 'Usure intérieure cohérente avec le kilométrage',
  },
  {
    key: 'int_equipment',
    step: 'Intérieur',
    label: 'Équipements fonctionnels (clim, vitres, multimédia)',
  },
  {
    key: 'eng_cold',
    step: 'Moteur',
    label: 'Démarrage à froid sans bruit anormal',
    critical: true,
  },
  {
    key: 'eng_fluids',
    step: 'Moteur',
    label: 'Niveaux et état de l’huile et du liquide de refroidissement',
  },
  {
    key: 'eng_smoke',
    step: 'Moteur',
    label: 'Pas de fumée anormale à l’échappement',
    critical: true,
  },
  {
    key: 'road_brakes',
    step: 'Essai routier',
    label: 'Freinage droit et efficace',
    critical: true,
  },
  { key: 'road_gearbox', step: 'Essai routier', label: 'Embrayage et boîte sans à-coup ni bruit' },
  { key: 'road_steering', step: 'Essai routier', label: 'Direction précise, pas de vibration' },
];

/** Gabarit + contrôles issus des fiches publiées (dédupliqués, au plus 12). */
export function buildVisitItems(
  knowledgeChecks: { id: string; checks: string[] }[],
): VisitTemplateItem[] {
  const seen = new Set<string>();
  const extra: VisitTemplateItem[] = [];
  for (const k of knowledgeChecks)
    k.checks.forEach((label, i) => {
      const norm = label.trim().toLowerCase();
      if (!norm || seen.has(norm) || extra.length >= 12) return;
      seen.add(norm);
      extra.push({
        key: `kb:${k.id.slice(0, 8)}:${i}`,
        step: 'Points de vigilance',
        label: label.trim().slice(0, 300),
        source_ref: k.id,
      });
    });
  return [...VISIT_TEMPLATE, ...extra];
}

export type VisitItemLike = { item_key: string; step: string; status: VisitItemStatus };

export function visitProgress(items: VisitItemLike[]) {
  const done = items.filter((i) => i.status !== 'not_checked').length;
  const issues = items.filter((i) => i.status === 'issue_found').length;
  return {
    done,
    total: items.length,
    percent: items.length ? Math.round((done / items.length) * 100) : 0,
    issues,
  };
}

const CRITICAL = new Set(VISIT_TEMPLATE.filter((t) => t.critical).map((t) => t.key));

/** Avis professionnel recommandé : problème sur un point critique, ou au moins 3 problèmes, ou point de vigilance en défaut. */
export function needsProfessionalAdvice(items: VisitItemLike[]) {
  const issues = items.filter((i) => i.status === 'issue_found');
  return (
    issues.length >= 3 ||
    issues.some((i) => CRITICAL.has(i.item_key) || i.item_key.startsWith('kb:'))
  );
}

export const visitSteps = <T extends { step: string }>(items: T[]) => [
  ...new Set(items.map((i) => i.step)),
];
