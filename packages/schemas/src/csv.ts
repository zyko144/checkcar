/**
 * Import CSV du parc (phase 9). Modèle documenté dans docs/pro-import-csv.md.
 * Chaque ligne est validée comme un brouillon de dossier ; aucune valeur n'est devinée.
 */
import { caseDraftSchema, type CaseDraft } from './index';

export const CSV_MAX_ROWS = 500;

/** En-tête (français) → champ. Les noms techniques anglais sont aussi acceptés. */
export const CSV_COLUMNS: {
  header: string;
  field: keyof CaseDraft;
  example: string;
  help: string;
}[] = [
  { header: 'marque', field: 'make', example: 'Peugeot', help: 'Texte' },
  { header: 'modele', field: 'model', example: '308', help: 'Texte' },
  { header: 'generation', field: 'generation', example: 'II', help: 'Texte, facultatif' },
  { header: 'annee', field: 'year', example: '2019', help: 'Entier' },
  {
    header: 'mise_en_circulation',
    field: 'first_registration_date',
    example: '2019-03-15',
    help: 'AAAA-MM-JJ ou JJ/MM/AAAA',
  },
  { header: 'finition', field: 'trim', example: 'Allure', help: 'Texte' },
  { header: 'motorisation', field: 'engine', example: '1.2 PureTech 130', help: 'Texte' },
  {
    header: 'carburant',
    field: 'fuel',
    example: 'essence',
    help: 'essence, diesel, hybride, hybride_rechargeable, electrique, gpl, autre',
  },
  { header: 'puissance_ch', field: 'power_hp', example: '130', help: 'Entier (ch)' },
  { header: 'boite', field: 'gearbox', example: 'manuelle', help: 'manuelle ou automatique' },
  {
    header: 'kilometrage',
    field: 'mileage_km',
    example: '72000',
    help: 'Entier (km), espaces acceptés',
  },
  { header: 'prix', field: 'price_eur', example: '14990', help: 'Entier (€), espaces acceptés' },
  {
    header: 'localisation',
    field: 'approx_location',
    example: 'Lyon',
    help: 'Ville ou département',
  },
  { header: 'lien_annonce', field: 'source_url', example: '', help: 'https://…, facultatif' },
  { header: 'notes', field: 'private_notes', example: '', help: 'Notes internes, facultatif' },
];

export const CSV_TEMPLATE = `${CSV_COLUMNS.map((c) => c.header).join(';')}\n${CSV_COLUMNS.map((c) => c.example).join(';')}\n`;

const FUEL: Record<string, string> = {
  essence: 'petrol',
  petrol: 'petrol',
  diesel: 'diesel',
  gazole: 'diesel',
  hybride: 'hybrid',
  hybrid: 'hybrid',
  hybride_rechargeable: 'plugin_hybrid',
  'hybride rechargeable': 'plugin_hybrid',
  plugin_hybrid: 'plugin_hybrid',
  electrique: 'electric',
  électrique: 'electric',
  electric: 'electric',
  gpl: 'lpg',
  lpg: 'lpg',
  autre: 'other',
  other: 'other',
};
const GEARBOX: Record<string, string> = {
  manuelle: 'manual',
  manual: 'manual',
  automatique: 'automatic',
  auto: 'automatic',
  automatic: 'automatic',
};

/** Découpe CSV (guillemets, séparateur ; , ou tabulation détecté sur l'en-tête). */
export function splitCsv(text: string): string[][] {
  const src = text.replace(/^\uFEFF/, '');
  const firstLine = src.split(/\r?\n/, 1)[0] ?? '';
  const sep = [';', '\t', ','].sort(
    (a, b) => firstLine.split(b).length - firstLine.split(a).length,
  )[0]!;
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i]!;
    if (quoted) {
      if (ch === '"' && src[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === sep) {
      row.push(cell);
      cell = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && src[i + 1] === '\n') i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else cell += ch;
  }
  if (cell || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => c.trim() !== ''));
}

const norm = (s: string) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase().replace(/\s+/g, '_');

export type CsvParseResult = {
  rows: { line: number; values: CaseDraft }[];
  errors: { line: number; message: string }[];
  unknownColumns: string[];
};

export function parseCaseCsv(text: string): CsvParseResult {
  const table = splitCsv(text);
  const out: CsvParseResult = { rows: [], errors: [], unknownColumns: [] };
  if (table.length < 2) {
    out.errors.push({
      line: 1,
      message:
        'Fichier vide : une ligne d’en-tête et au moins une ligne de véhicule sont attendues.',
    });
    return out;
  }
  const byHeader = new Map<string, keyof CaseDraft>();
  for (const c of CSV_COLUMNS) byHeader.set(c.header, c.field).set(norm(c.field), c.field);
  const header = table[0]!.map((h) => byHeader.get(norm(h)) ?? null);
  out.unknownColumns = table[0]!
    .filter((_, i) => !header[i])
    .map((h) => h.trim())
    .filter(Boolean);
  if (!header.includes('make') || !header.includes('model')) {
    out.errors.push({ line: 1, message: 'Colonnes « marque » et « modele » obligatoires.' });
    return out;
  }
  const body = table.slice(1);
  if (body.length > CSV_MAX_ROWS)
    out.errors.push({
      line: CSV_MAX_ROWS + 2,
      message: `Au-delà de ${CSV_MAX_ROWS} lignes, le reste est ignoré.`,
    });

  body.slice(0, CSV_MAX_ROWS).forEach((cells, i) => {
    const line = i + 2;
    const raw: Record<string, unknown> = {};
    header.forEach((field, j) => {
      if (!field) return;
      let v: unknown = (cells[j] ?? '').trim();
      if (v === '') return;
      if (field === 'fuel')
        v = FUEL[norm(v as string).replace(/_/g, ' ')] ?? FUEL[norm(v as string)] ?? v;
      if (field === 'gearbox') v = GEARBOX[norm(v as string)] ?? v;
      if (['year', 'power_hp', 'mileage_km', 'price_eur'].includes(field)) {
        const n = (v as string).replace(/[\s\u00a0\u202f€]|km|ch/gi, '').replace(',', '.');
        v = /^\d+(\.\d+)?$/.test(n) ? Math.round(Number(n)) : v;
      }
      if (field === 'first_registration_date') {
        const m = (v as string).match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
        if (m) v = `${m[3]}-${m[2]}-${m[1]}`;
      }
      raw[field] = v;
    });
    const parsed = caseDraftSchema.safeParse(raw);
    if (!parsed.success)
      out.errors.push({
        line,
        message: parsed.error.issues
          .map((x) => `${String(x.path[0] ?? '')} : ${x.message}`)
          .join(' ; '),
      });
    else if (!parsed.data.make || !parsed.data.model)
      out.errors.push({ line, message: 'Marque et modèle requis.' });
    else out.rows.push({ line, values: parsed.data });
  });
  return out;
}
