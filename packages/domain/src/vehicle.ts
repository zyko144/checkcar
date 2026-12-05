/** Dossier véhicule : champs, libellés, complétude, import d'annonce. Règles pures, partagées web/mobile/serveur. */

export const FUEL_TYPES = [
  'petrol',
  'diesel',
  'hybrid',
  'plugin_hybrid',
  'electric',
  'lpg',
  'other',
] as const;
export type FuelType = (typeof FUEL_TYPES)[number];
export const FUEL_LABEL: Record<FuelType, string> = {
  petrol: 'Essence',
  diesel: 'Diesel',
  hybrid: 'Hybride',
  plugin_hybrid: 'Hybride rechargeable',
  electric: 'Électrique',
  lpg: 'GPL',
  other: 'Autre',
};

export const GEARBOX_TYPES = ['manual', 'automatic'] as const;
export type GearboxType = (typeof GEARBOX_TYPES)[number];
export const GEARBOX_LABEL: Record<GearboxType, string> = {
  manual: 'Manuelle',
  automatic: 'Automatique',
};

export const SELLER_TYPES = ['private', 'professional'] as const;
export type SellerType = (typeof SELLER_TYPES)[number];
export const SELLER_LABEL: Record<SellerType, string> = {
  private: 'Particulier',
  professional: 'Professionnel',
};

export const PHOTO_KINDS = [
  'exterior',
  'interior',
  'engine',
  'defect',
  'document',
  'other',
] as const;
export type PhotoKind = (typeof PHOTO_KINDS)[number];
export const PHOTO_KIND_LABEL: Record<PhotoKind, string> = {
  exterior: 'Extérieur',
  interior: 'Intérieur',
  engine: 'Moteur',
  defect: 'Défaut',
  document: 'Document',
  other: 'Autre',
};

/** Champs suivis en provenance (ADR-0008), dans l'ordre d'affichage. */
export const CASE_FIELDS = [
  'make',
  'model',
  'generation',
  'year',
  'first_registration_date',
  'trim',
  'engine',
  'fuel',
  'power_hp',
  'gearbox',
  'mileage_km',
  'price_eur',
  'seller_type',
  'approx_location',
  'source_url',
] as const;
export type CaseField = (typeof CASE_FIELDS)[number];

export const CASE_FIELD_LABEL: Record<CaseField, string> = {
  make: 'Marque',
  model: 'Modèle',
  generation: 'Génération',
  year: 'Année',
  first_registration_date: 'Première mise en circulation',
  trim: 'Finition',
  engine: 'Motorisation / version',
  fuel: 'Carburant',
  power_hp: 'Puissance (ch)',
  gearbox: 'Boîte de vitesses',
  mileage_km: 'Kilométrage',
  price_eur: 'Prix demandé',
  seller_type: 'Type de vendeur',
  approx_location: 'Localisation (approx.)',
  source_url: 'Lien de l’annonce',
};

export type CaseValues = Partial<{
  make: string | null;
  model: string | null;
  generation: string | null;
  year: number | null;
  first_registration_date: string | null;
  trim: string | null;
  engine: string | null;
  fuel: FuelType | null;
  power_hp: number | null;
  gearbox: GearboxType | null;
  mileage_km: number | null;
  price_eur: number | null;
  seller_type: SellerType | null;
  approx_location: string | null;
  source_url: string | null;
}>;

/** Minimum demandé par le cahier (§2.2.5) pour activer un dossier. `engine` reste facultatif : « version à confirmer ». */
export const REQUIRED_FIELDS: CaseField[] = ['make', 'model', 'year', 'mileage_km', 'price_eur'];

/** Poids de complétude : informations utiles à l'analyse. Ce n'est PAS un indicateur de fiabilité mécanique. */
const WEIGHTS: Partial<Record<CaseField | 'photos', number>> = {
  make: 10,
  model: 10,
  year: 10,
  mileage_km: 10,
  price_eur: 10,
  engine: 10,
  fuel: 6,
  gearbox: 6,
  power_hp: 5,
  first_registration_date: 5,
  seller_type: 4,
  generation: 3,
  trim: 3,
  source_url: 3,
  photos: 5,
};

const filled = (v: unknown) =>
  v !== null && v !== undefined && !(typeof v === 'string' && v.trim() === '');

export type Completeness = {
  percent: number;
  level: 'low' | 'medium' | 'high';
  missing: CaseField[];
  missingRequired: CaseField[];
  hasPhotos: boolean;
};

export function caseCompleteness(c: CaseValues, photoCount = 0): Completeness {
  let total = 0;
  let got = 0;
  const missing: CaseField[] = [];
  for (const [k, w] of Object.entries(WEIGHTS) as [CaseField | 'photos', number][]) {
    total += w;
    const ok = k === 'photos' ? photoCount > 0 : filled(c[k]);
    if (ok) got += w;
    else if (k !== 'photos') missing.push(k);
  }
  const percent = Math.round((got / total) * 100);
  return {
    percent,
    level: percent >= 80 ? 'high' : percent >= 50 ? 'medium' : 'low',
    missing,
    missingRequired: REQUIRED_FIELDS.filter((f) => !filled(c[f])),
    hasPhotos: photoCount > 0,
  };
}

export const COMPLETENESS_LABEL = {
  low: 'Dossier incomplet',
  medium: 'Dossier partiel',
  high: 'Dossier bien renseigné',
} as const;

/** Titre lisible d'un dossier ; ne complète jamais une information absente. */
export function caseTitle(c: CaseValues) {
  const base = [c.make, c.model].filter(filled).join(' ') || 'Véhicule sans nom';
  return [base, c.engine, c.year].filter(filled).join(' · ');
}

export const formatPrice = (n?: number | null) =>
  n == null ? '—' : `${n.toLocaleString('fr-FR')} €`;
export const formatKm = (n?: number | null) =>
  n == null ? '—' : `${n.toLocaleString('fr-FR')} km`;

/** Formate une valeur de champ pour l'affichage (« À confirmer » si absente). */
export function formatCaseValue(field: CaseField, v: unknown): string {
  if (!filled(v)) return 'À confirmer';
  switch (field) {
    case 'fuel':
      return FUEL_LABEL[v as FuelType] ?? String(v);
    case 'gearbox':
      return GEARBOX_LABEL[v as GearboxType] ?? String(v);
    case 'seller_type':
      return SELLER_LABEL[v as SellerType] ?? String(v);
    case 'mileage_km':
      return formatKm(v as number);
    case 'price_eur':
      return formatPrice(v as number);
    case 'power_hp':
      return `${v} ch`;
    case 'first_registration_date':
      return new Date(String(v)).toLocaleDateString('fr-FR');
    default:
      return String(v);
  }
}

// ─── Import d'annonce (ADR-0005) ────────────────────────────────────

export type ListingAdapter = {
  key: string;
  kind: 'manual-entry' | 'authorized-provider' | 'user-supplied-data' | 'url-reference';
  status: 'active' | 'disabled';
  domains: string[];
};

/** Normalise une URL d'annonce (https, sans fragment ni paramètres de suivi). `null` si invalide. */
export function normalizeListingUrl(raw: string): { url: string; domain: string } | null {
  try {
    const u = new URL(raw.trim().match(/^https?:\/\//i) ? raw.trim() : `https://${raw.trim()}`);
    if (!/^https?:$/.test(u.protocol) || !u.hostname.includes('.')) return null;
    u.hash = '';
    for (const p of [...u.searchParams.keys()])
      if (/^(utm_|fbclid|gclid|xtor)/i.test(p)) u.searchParams.delete(p);
    return { url: u.toString(), domain: u.hostname.replace(/^www\./, '').toLowerCase() };
  } catch {
    return null;
  }
}

/**
 * Choisit l'adaptateur pour une URL : un fournisseur autorisé actif couvrant le domaine, sinon la simple référence d'URL.
 * Jamais d'extraction sans adaptateur autorisé.
 */
export function pickListingAdapter(domain: string, adapters: ListingAdapter[]) {
  const provider = adapters.find(
    (a) =>
      a.kind === 'authorized-provider' &&
      a.status === 'active' &&
      a.domains.some((d) => domain === d || domain.endsWith(`.${d}`)),
  );
  return (
    provider ?? {
      key: 'url-reference',
      kind: 'url-reference' as const,
      status: 'active' as const,
      domains: [],
    }
  );
}

/**
 * Détection simple de champs dans un texte d'annonce collé par l'utilisateur.
 * Ne renvoie que des suggestions à confirmer ; n'invente rien (pas de marque/modèle deviné).
 */
export function parseListingText(text: string): CaseValues {
  const t = text.replace(/\u00a0|\u202f/g, ' ');
  const out: CaseValues = {};
  const num = (s: string) => Number(s.replace(/[\s.]/g, ''));

  const km = t.match(/(\d{1,3}(?:[\s.]\d{3})+|\d{1,7})\s?km\b/i);
  if (km) out.mileage_km = num(km[1]!);

  const price = t.match(/(\d{1,3}(?:[\s.]\d{3})+|\d{3,7})\s?(?:€|eur\b|euros?\b)/i);
  if (price) out.price_eur = num(price[1]!);

  const year = t.match(/\b(19[5-9]\d|20[0-4]\d)\b/);
  if (year) out.year = Number(year[1]);

  const hp = t.match(/\b(\d{2,4})\s?(?:ch|cv)\b/i);
  if (hp) out.power_hp = Number(hp[1]);

  if (/hybride\s+rechargeable|plug-?in/i.test(t)) out.fuel = 'plugin_hybrid';
  else if (/hybride|hybrid/i.test(t)) out.fuel = 'hybrid';
  else if (/[ée]lectrique|\bev\b/i.test(t)) out.fuel = 'electric';
  else if (/diesel|\bhdi\b|\btdi\b|\bdci\b|\bcrdi\b|blue\s?hdi/i.test(t)) out.fuel = 'diesel';
  else if (/\bgpl\b/i.test(t)) out.fuel = 'lpg';
  else if (/essence|\btsi\b|\btfsi\b|puretech|\btce\b/i.test(t)) out.fuel = 'petrol';

  if (/bo[iî]te\s+auto|automatique|\bbva\b|\bdsg\b|\bedc\b|\beat\d?\b|s\s?tronic/i.test(t))
    out.gearbox = 'automatic';
  else if (/manuelle|\bbvm\d?\b/i.test(t)) out.gearbox = 'manual';

  if (/\bparticulier\b/i.test(t)) out.seller_type = 'private';
  else if (/\bprofessionnel\b|\bgarage\b|\bconcession/i.test(t)) out.seller_type = 'professional';

  return out;
}

/** Sites d'annonces connus : affichage uniquement (aucune extraction sans adaptateur autorisé). */
export const LISTING_SITES: Record<string, string> = {
  'leboncoin.fr': 'Leboncoin',
  'lacentrale.fr': 'La Centrale',
  'autoscout24.fr': 'AutoScout24',
  'paruvendu.fr': 'ParuVendu',
  'largus.fr': 'L’argus',
  'aramisauto.com': 'Aramisauto',
  'spoticar.fr': 'Spoticar',
};

export const listingSiteLabel = (domain: string) =>
  Object.entries(LISTING_SITES).find(([d]) => domain === d || domain.endsWith(`.${d}`))?.[1] ??
  domain;

/** Première URL http(s) trouvée dans un texte (partage d'app : « Titre https://… »). */
export function extractUrl(text: string): string | null {
  return text.match(/https?:\/\/[^\s<>"']+/i)?.[0]?.replace(/[).,;!?]+$/, '') ?? null;
}

/**
 * Collage intelligent : lien seul, texte d'annonce, ou texte partagé contenant un lien.
 * Renvoie l'URL normalisée éventuelle et les suggestions détectées dans le texte (à confirmer).
 */
export function smartPaste(input: string): {
  url: string | null;
  domain: string | null;
  site: string | null;
  values: CaseValues;
} {
  const raw = input.trim();
  const found = extractUrl(raw) ?? (/^[\w.-]+\.[a-z]{2,}\/\S*$/i.test(raw) ? raw : null);
  const norm = found ? normalizeListingUrl(found) : null;
  const rest = found ? raw.replace(found, ' ') : raw;
  return {
    url: norm?.url ?? null,
    domain: norm?.domain ?? null,
    site: norm ? listingSiteLabel(norm.domain) : null,
    values: rest.trim() ? parseListingText(rest) : {},
  };
}
