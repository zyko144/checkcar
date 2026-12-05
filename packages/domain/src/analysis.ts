/**
 * Moteur d'analyse déterministe (phase 6). Pur et testable : il ne produit que des constats dérivés
 * des données fournies et des fiches publiées. L'IA éventuelle n'ajoute qu'un résumé et des points « à vérifier »
 * reliés à des champs existants (voir mergeAiEnrichment).
 */
import type { Provenance, Severity } from './index';
import {
  caseCompleteness,
  CASE_FIELD_LABEL,
  CASE_FIELDS,
  caseTitle,
  type CaseField,
  type CaseValues,
} from './vehicle';

export const ANALYSIS_ENGINE_VERSION = 'rules@2';

export type CheckStatus = 'ok' | 'to_verify' | 'inconsistent' | 'unknown';
export type ConsistencyCheck = {
  id: string;
  label: string;
  status: CheckStatus;
  explanation: string;
  evidence_refs: CaseField[];
  origin: 'rules' | 'ai_inference';
};
export type WatchPoint = {
  knowledge_item_id: string;
  title: string;
  applicability: 'confirmed' | 'possible';
  severity: Severity;
  what_to_ask: string[];
  what_to_check: string[];
  source_refs: { url: string; publisher: string }[];
};
export type NegotiationPoint = {
  /** Argument factuel à présenter au vendeur. */
  argument: string;
  /** Ce sur quoi il repose (constat du dossier), pour rester honnête. */
  based_on: string;
  /** Formulation possible, polie et vérifiable. */
  how_to_say: string;
  strength: 'strong' | 'medium';
};

export type AnalysisReport = {
  engine_version: string;
  summary: string;
  summary_origin: 'rules' | 'ai_inference';
  vehicle_match: {
    status: 'confirmed' | 'probable' | 'insufficient_data';
    label: string;
    missing_fields: CaseField[];
  };
  listing_completeness: {
    level: 'low' | 'medium' | 'high';
    percent: number;
    missing_items: string[];
  };
  consistency_checks: ConsistencyCheck[];
  known_watch_points: WatchPoint[];
  questions_for_seller: string[];
  visit_checklist: string[];
  /** Pistes de négociation fondées sur les constats ; jamais de montant inventé. Absent des anciens rapports. */
  negotiation?: { points: NegotiationPoint[]; tips: string[]; script?: string };
  price_assessment: { status: 'unavailable'; reason: string };
  provenance: Partial<Record<CaseField, Provenance>>;
  limitations: string[];
  generated_at: string;
};

export type AnalysisKnowledge = {
  id: string;
  title: string;
  severity: Severity;
  match: 'specific' | 'general';
  questions: string[];
  checks: string[];
  sources: { url: string; publisher: string; qualified: boolean }[];
};

export type AnalysisInput = {
  values: CaseValues;
  provenance: Partial<Record<CaseField, Provenance>>;
  photoCount: number;
  documentCount: number;
  knowledge: AnalysisKnowledge[];
  now?: Date;
};

const has = (v: unknown) =>
  v !== null && v !== undefined && !(typeof v === 'string' && v.trim() === '');
const uniq = (a: string[]) => [...new Set(a.map((x) => x.trim()).filter(Boolean))];

const GENERIC_QUESTIONS = [
  'Pouvez-vous me montrer les factures d’entretien et le carnet ?',
  'Combien de propriétaires le véhicule a-t-il eus ?',
  'Le véhicule a-t-il subi un accident ou des réparations de carrosserie ?',
  'Quelle est la date du dernier contrôle technique et y a-t-il des défauts à corriger ?',
  'Pouvez-vous me partager le rapport HistoVec du véhicule ?',
  'Pourquoi vendez-vous le véhicule ?',
];

const GENERIC_CHECKLIST = [
  'Vérifier que le numéro VIN correspond à la carte grise et au contrôle technique',
  'Contrôler l’usure et la marque des quatre pneus',
  'Observer l’alignement et la teinte des éléments de carrosserie',
  'Démarrer moteur froid si possible et écouter les bruits anormaux',
  'Vérifier l’absence de voyant allumé au tableau de bord',
  'Faire un essai routier (freinage, embrayage/boîte, direction)',
];

/**
 * Questions adaptées à CE véhicule, déduites de ses caractéristiques (kilométrage, âge, carburant, boîte, vendeur…).
 * Elles passent avant les questions génériques.
 */
export function contextualQuestions(v: CaseValues, now = new Date()): string[] {
  const q: string[] = [];
  const age = v.year ? Math.max(0, now.getFullYear() - v.year) : null;
  const perYear = v.mileage_km != null && age != null ? v.mileage_km / Math.max(1, age) : null;
  if (perYear != null && perYear > 25000) {
    q.push(
      'Pourquoi le véhicule a-t-il autant roulé ? Plutôt autoroute (moins usant) ou ville / courts trajets ?',
    );
    q.push('Était-ce un véhicule de société, de VTC ou de location ?');
    q.push(
      'Quelles pièces d’usure ont été changées récemment (embrayage, freins, amortisseurs, distribution) ?',
    );
  } else if (perYear != null && age != null && age >= 3 && perYear < 5000) {
    q.push(
      'Pourquoi a-t-il si peu roulé ? Est-il resté longtemps immobilisé, et où était-il stationné ?',
    );
    q.push(
      'A-t-il été entretenu chaque année malgré le faible kilométrage (vidange, batterie, pneus) ?',
    );
  }
  if (v.mileage_km != null && v.mileage_km >= 100000)
    q.push(
      'La courroie ou chaîne de distribution a-t-elle été remplacée ? À quel kilométrage, avec facture ?',
    );
  if (age != null && age >= 10)
    q.push(
      'Y a-t-il de la corrosion sur le soubassement ou les bas de caisse ? Le véhicule a-t-il dormi dehors ?',
    );
  if (v.fuel === 'diesel')
    q.push(
      'Le véhicule fait-il surtout des trajets courts ? Des soucis de filtre à particules ou de vanne EGR ?',
    );
  if (v.fuel === 'electric' || v.fuel === 'plugin_hybrid')
    q.push(
      'Pouvez-vous fournir un certificat de santé de la batterie (SOH) ? Comment était-il rechargé (prise, borne rapide) ?',
    );
  if (v.fuel === 'hybrid') q.push('La batterie hybride a-t-elle déjà été contrôlée ou remplacée ?');
  if (v.fuel === 'lpg')
    q.push('L’installation GPL est-elle d’origine ou montée après coup ? Avec quel certificat ?');
  if (v.gearbox === 'automatic')
    q.push(
      'La vidange de la boîte automatique a-t-elle été faite ? Y a-t-il des à-coups au passage des rapports ?',
    );
  if (v.power_hp != null && v.power_hp >= 200)
    q.push('Le véhicule a-t-il été reprogrammé ou utilisé sur circuit ?');
  if (v.seller_type === 'professional')
    q.push('Quelle garantie proposez-vous, et que couvre-t-elle exactement ?');
  if (v.seller_type === 'private') q.push('Depuis quand l’avez-vous, et pourquoi le vendez-vous ?');
  return q;
}

/** Contrôles de cohérence fondés uniquement sur les champs du dossier. */
export function consistencyChecks(v: CaseValues, now = new Date()): ConsistencyCheck[] {
  const out: ConsistencyCheck[] = [];
  const thisYear = now.getFullYear();

  // Année / première mise en circulation
  if (has(v.year) && has(v.first_registration_date)) {
    const reg = new Date(String(v.first_registration_date)).getFullYear();
    const gap = Math.abs(reg - (v.year as number));
    out.push({
      id: 'year_vs_registration',
      label: 'Année et mise en circulation',
      status: gap <= 1 ? 'ok' : 'inconsistent',
      explanation:
        gap <= 1
          ? 'L’année et la date de première mise en circulation concordent.'
          : `L’année indiquée (${v.year}) et la mise en circulation (${reg}) diffèrent de ${gap} ans : à faire confirmer sur la carte grise.`,
      evidence_refs: ['year', 'first_registration_date'],
      origin: 'rules',
    });
  }

  // Kilométrage annuel
  if (has(v.mileage_km) && has(v.year)) {
    const age = Math.max(1, thisYear - (v.year as number));
    const perYear = Math.round((v.mileage_km as number) / age);
    let status: CheckStatus = 'ok';
    let explanation = `Environ ${perYear.toLocaleString('fr-FR')} km par an : usage courant.`;
    if (perYear > 35000) {
      status = 'to_verify';
      explanation = `Environ ${perYear.toLocaleString('fr-FR')} km par an : usage intensif, vérifier l’entretien correspondant.`;
    } else if (age >= 3 && perYear < 3000) {
      status = 'to_verify';
      explanation = `Environ ${perYear.toLocaleString('fr-FR')} km par an : kilométrage faible, à justifier par l’historique (contrôles techniques, factures, HistoVec).`;
    }
    out.push({
      id: 'mileage_per_year',
      label: 'Kilométrage cohérent avec l’âge',
      status,
      explanation,
      evidence_refs: ['mileage_km', 'year'],
      origin: 'rules',
    });
  } else {
    out.push({
      id: 'mileage_per_year',
      label: 'Kilométrage cohérent avec l’âge',
      status: 'unknown',
      explanation: 'Année ou kilométrage manquant : contrôle impossible.',
      evidence_refs: [],
      origin: 'rules',
    });
  }

  // Version / motorisation
  out.push(
    has(v.engine)
      ? {
          id: 'engine_known',
          label: 'Motorisation identifiée',
          status: 'to_verify',
          explanation: `Motorisation déclarée « ${v.engine} » : à confirmer sur la carte grise ou les documents (code moteur si possible).`,
          evidence_refs: ['engine'],
          origin: 'rules',
        }
      : {
          id: 'engine_known',
          label: 'Motorisation identifiée',
          status: 'unknown',
          explanation:
            'Version à confirmer : sans motorisation exacte, les points de vigilance restent généraux.',
          evidence_refs: [],
          origin: 'rules',
        },
  );

  // Électrique avec boîte manuelle
  if (v.fuel === 'electric' && v.gearbox === 'manual') {
    out.push({
      id: 'electric_manual',
      label: 'Carburant et boîte',
      status: 'inconsistent',
      explanation:
        'Une voiture électrique n’a normalement pas de boîte manuelle : une des deux informations est probablement erronée.',
      evidence_refs: ['fuel', 'gearbox'],
      origin: 'rules',
    });
  }

  // Année future
  if (has(v.year) && (v.year as number) > thisYear + 1) {
    out.push({
      id: 'year_future',
      label: 'Année plausible',
      status: 'inconsistent',
      explanation: `Année ${v.year} postérieure à l’année en cours.`,
      evidence_refs: ['year'],
      origin: 'rules',
    });
  }
  return out;
}

export function buildAnalysis(input: AnalysisInput): AnalysisReport {
  const now = input.now ?? new Date();
  const v = input.values;
  const comp = caseCompleteness(v, input.photoCount);
  const checks = consistencyChecks(v, now);

  const identity: CaseField[] = ['make', 'model', 'year', 'engine'];
  const missingIdentity = identity.filter((f) => !has(v[f]));
  const matchStatus =
    missingIdentity.length === 0
      ? 'confirmed'
      : has(v.make) && has(v.model) && has(v.year)
        ? 'probable'
        : 'insufficient_data';

  // Points de vigilance : uniquement des fiches publiées avec au moins une source qualifiée
  const watch: WatchPoint[] = input.knowledge
    .filter((k) => k.sources.some((s) => s.qualified))
    .map((k) => ({
      knowledge_item_id: k.id,
      title: k.title,
      applicability: k.match === 'specific' ? 'confirmed' : 'possible',
      severity: k.severity,
      what_to_ask: k.questions,
      what_to_check: k.checks,
      source_refs: k.sources
        .filter((s) => s.qualified)
        .map(({ url, publisher }) => ({ url, publisher })),
    }));

  const missingItems = [
    ...comp.missing.slice(0, 8).map((f) => CASE_FIELD_LABEL[f]),
    ...(input.documentCount === 0
      ? ['Contrôle technique', 'Factures d’entretien', 'Rapport HistoVec partagé par le vendeur']
      : []),
    ...(input.photoCount === 0 ? ['Photos du véhicule'] : []),
  ];

  const limitations = [
    'Analyse fondée uniquement sur les informations et documents fournis ; elle ne remplace pas une inspection mécanique.',
    ...(Object.values(input.provenance).some((p) => p === 'document')
      ? []
      : [
          'Aucune information n’a encore été confirmée par un document (carte grise, contrôle technique, factures).',
        ]),
    ...(watch.length === 0
      ? [
          'Aucune fiche publiée ne couvre ce véhicule : information insuffisante, cela ne signifie pas qu’il est fiable.',
        ]
      : []),
    ...(watch.some((w) => w.applicability === 'possible')
      ? [
          'Certains points de vigilance concernent le modèle en général : la variante exacte n’est pas confirmée.',
        ]
      : []),
    'Aucune estimation de prix : CheckCar ne dispose pas de source de marché autorisée pour l’instant.',
  ];

  const issues = checks.filter((c) => c.status === 'inconsistent').length;
  const toVerify = checks.filter((c) => c.status === 'to_verify').length;
  const summary = [
    `${caseTitle(v)} : dossier ${comp.level === 'high' ? 'bien renseigné' : comp.level === 'medium' ? 'partiel' : 'incomplet'} (${comp.percent} %).`,
    issues
      ? `${issues} incohérence(s) à éclaircir avec le vendeur.`
      : 'Aucune incohérence détectée dans les informations fournies.',
    toVerify ? `${toVerify} point(s) à vérifier.` : '',
    watch.length
      ? `${watch.length} point(s) de vigilance documenté(s) pour ce modèle.`
      : 'Pas de point de vigilance documenté pour ce modèle à ce jour.',
  ]
    .filter(Boolean)
    .join(' ');

  return {
    negotiation: negotiationPoints(v, checks, watch, input.documentCount, input.photoCount),
    engine_version: ANALYSIS_ENGINE_VERSION,
    summary,
    summary_origin: 'rules',
    vehicle_match: { status: matchStatus, label: caseTitle(v), missing_fields: missingIdentity },
    listing_completeness: {
      level: comp.level,
      percent: comp.percent,
      missing_items: uniq(missingItems),
    },
    consistency_checks: checks,
    known_watch_points: watch,
    questions_for_seller: uniq([
      ...contextualQuestions(v, now),
      ...watch.flatMap((w) => w.what_to_ask),
      ...GENERIC_QUESTIONS,
    ]).slice(0, 15),
    visit_checklist: uniq([...watch.flatMap((w) => w.what_to_check), ...GENERIC_CHECKLIST]).slice(
      0,
      20,
    ),
    price_assessment: {
      status: 'unavailable',
      reason: 'Aucune source de prix de marché autorisée n’est configurée.',
    },
    provenance: Object.fromEntries(
      CASE_FIELDS.map((f) => [f, has(v[f]) ? (input.provenance[f] ?? 'user_input') : 'unknown']),
    ) as AnalysisReport['provenance'],
    limitations,
    generated_at: now.toISOString(),
  };
}

/**
 * Pistes de négociation : chaque argument découle d'un constat du dossier (document manquant, incohérence,
 * point de vigilance sourcé, kilométrage). Aucun prix ni montant de réparation n'est avancé.
 */
export function negotiationPoints(
  v: CaseValues,
  checks: ConsistencyCheck[],
  watch: WatchPoint[],
  documentCount: number,
  photoCount: number,
): { points: NegotiationPoint[]; tips: string[] } {
  const points: NegotiationPoint[] = [];
  if (documentCount === 0)
    points.push({
      argument: 'Historique d’entretien non justifié',
      based_on: 'Aucun contrôle technique ni facture dans le dossier',
      how_to_say:
        'Sans factures ni contrôle technique récent, je dois prévoir une révision complète à mes frais : pouvez-vous en tenir compte dans le prix ?',
      strength: 'strong',
    });
  for (const c of checks.filter((x) => x.status === 'inconsistent' && x.origin === 'rules'))
    points.push({
      argument: c.label,
      based_on: c.explanation,
      how_to_say: `J’ai relevé une incohérence (${c.label.toLowerCase()}). Tant qu’elle n’est pas éclaircie par un document, elle pèse sur ma décision et sur le prix.`,
      strength: 'strong',
    });
  const km = checks.find((x) => x.id === 'mileage_per_year');
  if (
    km?.status === 'to_verify' &&
    v.mileage_km != null &&
    v.year != null &&
    v.mileage_km / Math.max(1, new Date().getFullYear() - v.year) > 35000
  )
    points.push({
      argument: 'Kilométrage élevé pour l’âge',
      based_on: km.explanation,
      how_to_say:
        'Avec ce kilométrage, plusieurs pièces d’usure arrivent en fin de vie : quelles interventions ont déjà été faites ?',
      strength: 'medium',
    });
  for (const w of watch.filter((x) => x.severity === 'high').slice(0, 3))
    points.push({
      argument: `Point de vigilance connu : ${w.title}`,
      based_on: `Fiche sourcée (${w.source_refs.map((s) => s.publisher).join(', ')})${w.applicability === 'possible' ? ', version à confirmer' : ''}`,
      how_to_say: `Ce modèle est connu pour « ${w.title} ». Avez-vous une facture prouvant que c’est traité ? Sinon, le coût d’une éventuelle intervention doit être pris en compte.`,
      strength: w.applicability === 'confirmed' ? 'strong' : 'medium',
    });
  if (photoCount < 3)
    points.push({
      argument: 'Peu de photos',
      based_on: `${photoCount} photo(s) dans le dossier`,
      how_to_say:
        'Pouvez-vous m’envoyer des photos de chaque côté, de l’intérieur et du compteur avant que je me déplace ?',
      strength: 'medium',
    });
  return {
    points: points.slice(0, 8),
    tips: [
      'Posez d’abord vos questions, négociez après : chaque réponse floue ou document manquant devient un argument.',
      'Appuyez-vous sur des faits vérifiables (factures, contrôle technique, annonces comparables que vous avez trouvées), jamais sur une impression.',
      'Comparez avec les annonces similaires (bouton « Annonces similaires moins chères ») pour situer le prix demandé.',
      'Les défauts constatés pendant la visite (pneus, freins, carrosserie) se négocient sur devis : demandez un devis à un garage si besoin.',
      'Restez courtois et prêt à partir : une offre argumentée passe mieux qu’un rabais demandé sans raison.',
    ],
  };
}

export type AiEnrichment = {
  summary?: unknown;
  extra_checks?: unknown;
  negotiation_script?: unknown;
};

/**
 * Fusionne la sortie IA sous contrôle : résumé borné, au plus 3 points « à vérifier » dont chaque référence
 * doit désigner un champ renseigné du dossier. Tout le reste est ignoré (jamais corrigé ni complété).
 */
export function mergeAiEnrichment(
  report: AnalysisReport,
  values: CaseValues,
  ai: AiEnrichment | null,
): AnalysisReport {
  if (!ai || typeof ai !== 'object') return report;
  const out = { ...report };
  if (
    typeof ai.summary === 'string' &&
    ai.summary.trim().length >= 20 &&
    ai.summary.length <= 1200
  ) {
    out.summary = ai.summary.trim();
    out.summary_origin = 'ai_inference';
  }
  // Script de négociation rédigé par l'IA : borné, sans montant chiffré (les montants restent calculés par CheckCar)
  if (out.negotiation && typeof ai.negotiation_script === 'string') {
    const t = ai.negotiation_script.trim();
    if (t.length >= 40 && t.length <= 900 && !/\d[\d\s.]*\s?(€|euros?)/i.test(t))
      out.negotiation = { ...out.negotiation, script: t };
  }
  if (Array.isArray(ai.extra_checks)) {
    const extra = ai.extra_checks
      .filter(
        (c): c is { label: string; explanation: string; evidence_refs: string[] } =>
          !!c &&
          typeof c.label === 'string' &&
          typeof c.explanation === 'string' &&
          Array.isArray(c.evidence_refs) &&
          c.label.length <= 120 &&
          c.explanation.length <= 500,
      )
      .map((c) => ({
        ...c,
        evidence_refs: c.evidence_refs.filter(
          (r): r is CaseField =>
            (CASE_FIELDS as readonly string[]).includes(r) && has(values[r as CaseField]),
        ),
      }))
      .filter((c) => c.evidence_refs.length > 0)
      .slice(0, 3)
      .map((c, i): ConsistencyCheck => ({
        id: `ai_${i + 1}`,
        label: c.label.trim(),
        status: 'to_verify',
        explanation: c.explanation.trim(),
        evidence_refs: c.evidence_refs,
        origin: 'ai_inference',
      }));
    out.consistency_checks = [...report.consistency_checks, ...extra];
  }
  return out;
}

export const CHECK_STATUS_LABEL: Record<CheckStatus, string> = {
  ok: 'Cohérent',
  to_verify: 'À vérifier',
  inconsistent: 'Incohérence possible',
  unknown: 'Inconnu',
};
export const MATCH_LABEL = {
  confirmed: 'Véhicule identifié',
  probable: 'Version à confirmer',
  insufficient_data: 'Identification insuffisante',
} as const;
