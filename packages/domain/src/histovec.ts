/**
 * Comparaison annonce ⇄ rapport HistoVec (saisi ou lu sur captures, confirmé par l'utilisateur).
 * Aucune déduction au-delà des données : une information absente reste « inconnue ».
 */
export type HistovecData = {
  report_date?: string | null;
  first_registration_date?: string | null;
  owners_count?: number | null;
  fuel?: string | null;
  claims_count?: number | null;
  has_gage?: boolean | null;
  has_opposition?: boolean | null;
  stolen?: boolean | null;
  last_ct_date?: string | null;
  last_ct_result?: 'favorable' | 'defavorable' | 'contre_visite' | null;
  mileage_history?: { date: string; km: number }[];
};
export type HistovecCaseValues = {
  first_registration_date?: string | null;
  year?: number | null;
  mileage_km?: number | null;
  fuel?: string | null;
};
export type HistovecCheck = {
  key: string;
  label: string;
  status: 'ok' | 'warning' | 'danger' | 'unknown' | 'info';
  detail: string;
};

const FUEL_WORDS: Record<string, string[]> = {
  petrol: ['essence'],
  diesel: ['diesel', 'gazole', 'gasoil'],
  hybrid: ['hybride'],
  plugin_hybrid: ['hybride rechargeable', 'rechargeable'],
  electric: ['electrique', 'électrique'],
  lpg: ['gpl'],
};
const fmtKm = (n: number) => `${n.toLocaleString('fr-FR')} km`;
const fmtDate = (d: string) =>
  new Date(`${d}T00:00:00Z`).toLocaleDateString('fr-FR', { timeZone: 'UTC' });
const monthsBetween = (a: string, b: Date) =>
  (b.getTime() - new Date(`${a}T00:00:00Z`).getTime()) / (30.44 * 864e5);

export function compareHistovec(
  c: HistovecCaseValues,
  h: HistovecData,
  now = new Date(),
): HistovecCheck[] {
  const out: HistovecCheck[] = [];

  // Date de première immatriculation
  if (!h.first_registration_date)
    out.push({
      key: 'registration',
      label: 'Première immatriculation',
      status: 'unknown',
      detail: 'Non relevée dans le rapport.',
    });
  else if (c.first_registration_date)
    out.push(
      c.first_registration_date === h.first_registration_date
        ? {
            key: 'registration',
            label: 'Première immatriculation',
            status: 'ok',
            detail: `Identique à l’annonce (${fmtDate(h.first_registration_date)}).`,
          }
        : {
            key: 'registration',
            label: 'Première immatriculation',
            status: 'danger',
            detail: `Annonce : ${fmtDate(c.first_registration_date)} · HistoVec : ${fmtDate(h.first_registration_date)}. Demandez une explication au vendeur.`,
          },
    );
  else if (c.year)
    out.push(
      Number(h.first_registration_date.slice(0, 4)) === c.year
        ? {
            key: 'registration',
            label: 'Première immatriculation',
            status: 'ok',
            detail: `Année cohérente avec l’annonce (${c.year}).`,
          }
        : {
            key: 'registration',
            label: 'Première immatriculation',
            status: 'warning',
            detail: `Annonce : ${c.year} · HistoVec : ${fmtDate(h.first_registration_date)}. L’année du modèle peut différer de la date d’immatriculation : à vérifier.`,
          },
    );
  else
    out.push({
      key: 'registration',
      label: 'Première immatriculation',
      status: 'info',
      detail: `${fmtDate(h.first_registration_date)} (pas de date dans l’annonce pour comparer).`,
    });

  // Kilométrage
  const hist = [...(h.mileage_history ?? [])].sort((a, b) => a.date.localeCompare(b.date));
  const drop = hist.findIndex((x, i) => i > 0 && x.km < hist[i - 1]!.km);
  const last = hist.at(-1);
  if (!hist.length)
    out.push({
      key: 'mileage',
      label: 'Historique du kilométrage',
      status: 'unknown',
      detail: 'Aucun relevé saisi.',
    });
  else if (drop > 0)
    out.push({
      key: 'mileage',
      label: 'Historique du kilométrage',
      status: 'danger',
      detail: `Le kilométrage baisse entre le ${fmtDate(hist[drop - 1]!.date)} (${fmtKm(hist[drop - 1]!.km)}) et le ${fmtDate(hist[drop]!.date)} (${fmtKm(hist[drop]!.km)}). C’est un signal de fraude possible au compteur.`,
    });
  else if (c.mileage_km != null && last && c.mileage_km < last.km)
    out.push({
      key: 'mileage',
      label: 'Historique du kilométrage',
      status: 'danger',
      detail: `L’annonce affiche ${fmtKm(c.mileage_km)}, moins que le dernier relevé HistoVec (${fmtKm(last.km)} le ${fmtDate(last.date)}).`,
    });
  else
    out.push({
      key: 'mileage',
      label: 'Historique du kilométrage',
      status: 'ok',
      detail: `${hist.length} relevé(s) en progression${c.mileage_km != null && last ? `, cohérent(s) avec les ${fmtKm(c.mileage_km)} annoncés` : ''}.`,
    });

  // Contrôle technique (vente d'une voiture de plus de 4 ans : CT de moins de 6 mois)
  if (!h.last_ct_date)
    out.push({
      key: 'ct',
      label: 'Dernier contrôle technique',
      status: 'unknown',
      detail: 'Non relevé.',
    });
  else {
    const old = monthsBetween(h.last_ct_date, now) > 6;
    const age = h.first_registration_date
      ? monthsBetween(h.first_registration_date, now) / 12
      : null;
    const res = h.last_ct_result;
    const status =
      res === 'defavorable' || res === 'contre_visite' || (old && (age === null || age > 4))
        ? 'warning'
        : 'ok';
    const parts = [
      `Le ${fmtDate(h.last_ct_date)}${res ? ` : ${res === 'favorable' ? 'favorable' : res === 'defavorable' ? 'défavorable' : 'contre-visite'}` : ''}.`,
    ];
    if (res === 'contre_visite')
      parts.push('Vérifiez que la contre-visite a été faite (délai de 2 mois).');
    if (old && (age === null || age > 4))
      parts.push(
        'Plus de 6 mois : pour vendre une voiture de plus de 4 ans, le vendeur doit fournir un contrôle de moins de 6 mois.',
      );
    out.push({ key: 'ct', label: 'Dernier contrôle technique', status, detail: parts.join(' ') });
  }

  // Situation administrative
  const admin = (
    key: string,
    label: string,
    v: boolean | null | undefined,
    bad: string,
    good: string,
  ) =>
    out.push(
      v == null
        ? { key, label, status: 'unknown', detail: 'Non relevé.' }
        : v
          ? { key, label, status: 'danger', detail: bad }
          : { key, label, status: 'ok', detail: good },
    );
  admin(
    'gage',
    'Gage',
    h.has_gage,
    'Un gage est inscrit : il peut empêcher le transfert de la carte grise.',
    'Aucun gage inscrit.',
  );
  admin(
    'opposition',
    'Opposition',
    h.has_opposition,
    'Une opposition est inscrite : la carte grise ne pourra pas être transférée tant qu’elle n’est pas levée.',
    'Aucune opposition inscrite.',
  );
  admin(
    'stolen',
    'Déclaration de vol',
    h.stolen,
    'Le véhicule est signalé volé. Ne poursuivez pas l’achat.',
    'Non signalé volé.',
  );

  // Sinistres
  if (h.claims_count == null)
    out.push({
      key: 'claims',
      label: 'Sinistres déclarés',
      status: 'unknown',
      detail: 'Non relevé.',
    });
  else if (h.claims_count > 0)
    out.push({
      key: 'claims',
      label: 'Sinistres déclarés',
      status: 'warning',
      detail: `${h.claims_count} sinistre(s) : demandez les factures de réparation et vérifiez les zones concernées pendant la visite.`,
    });
  else
    out.push({
      key: 'claims',
      label: 'Sinistres déclarés',
      status: 'ok',
      detail: 'Aucun sinistre déclaré dans le rapport.',
    });

  // Propriétaires et énergie : information à rapprocher de ce que dit le vendeur
  if (h.owners_count != null)
    out.push({
      key: 'owners',
      label: 'Propriétaires successifs',
      status: 'info',
      detail: `${h.owners_count} titulaire(s) : à comparer avec ce qu’annonce le vendeur (« première main », etc.).`,
    });
  if (h.fuel && c.fuel && FUEL_WORDS[c.fuel]) {
    const f = h.fuel.toLowerCase();
    const match = FUEL_WORDS[c.fuel]!.some((w) => f.includes(w));
    out.push(
      match
        ? {
            key: 'fuel',
            label: 'Énergie',
            status: 'ok',
            detail: `Identique à l’annonce (${h.fuel}).`,
          }
        : {
            key: 'fuel',
            label: 'Énergie',
            status: 'warning',
            detail: `HistoVec indique « ${h.fuel} », différent de l’annonce.`,
          },
    );
  }
  return out;
}
