/**
 * Recherche d'annonces similaires moins chères : on construit des liens de recherche pré-remplis
 * vers les sites d'annonces. L'utilisateur navigue lui-même sur leur site : aucun scraping, rien n'est stocké.
 */
import type { CaseValues } from './vehicle';
import { FUEL_LABEL, GEARBOX_LABEL } from './vehicle';

export type SimilarLink = {
  site: 'leboncoin' | 'lacentrale' | 'autoscout24';
  label: string;
  url: string;
};
export type SimilarSearch = { criteria: string[]; links: SimilarLink[] };

const slug = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
const upper = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toUpperCase();

const LBC_FUEL: Partial<Record<string, string>> = {
  petrol: '1',
  diesel: '2',
  lpg: '3',
  electric: '4',
  hybrid: '6',
  plugin_hybrid: '6',
};
const LC_FUEL: Partial<Record<string, string>> = {
  petrol: 'ess',
  diesel: 'dies',
  electric: 'elec',
  hybrid: 'hyb',
  plugin_hybrid: 'plug_hyb',
  lpg: 'gpl',
};
const AS_FUEL: Partial<Record<string, string>> = {
  petrol: 'B',
  diesel: 'D',
  electric: 'E',
  hybrid: '2',
  plugin_hybrid: '2',
  lpg: 'L',
};

export function similarSearch(v: CaseValues): SimilarSearch | null {
  if (!v.make || !v.model) return null;
  const year = v.year ?? null;
  const yMin = year ? year - 1 : null;
  const yMax = year ? year + 1 : null;
  const priceMax = v.price_eur ? Math.max(500, Math.floor(v.price_eur * 0.99)) : null; // strictement moins cher
  const kmMax = v.mileage_km ? Math.ceil((v.mileage_km * 1.15) / 5000) * 5000 : null;

  const criteria = [
    `${v.make} ${v.model}`,
    v.engine ? `motorisation « ${v.engine} » (mot-clé, Leboncoin)` : null,
    v.fuel ? FUEL_LABEL[v.fuel] : null,
    v.gearbox ? `boîte ${GEARBOX_LABEL[v.gearbox].toLowerCase()}` : null,
    yMin ? `${yMin} à ${yMax}` : null,
    kmMax ? `moins de ${kmMax.toLocaleString('fr-FR')} km` : null,
    priceMax ? `moins de ${priceMax.toLocaleString('fr-FR')} €` : null,
  ].filter((x): x is string => !!x);

  const lbc = new URLSearchParams({
    u_car_brand: upper(v.make),
    u_car_model: `${upper(v.make)}_${v.model.trim()}`,
  });
  if (v.engine) lbc.set('text', v.engine);
  if (priceMax) lbc.set('price', `min-${priceMax}`);
  if (kmMax) lbc.set('mileage', `min-${kmMax}`);
  if (yMin) lbc.set('regdate', `${yMin}-${yMax}`);
  if (v.fuel && LBC_FUEL[v.fuel]) lbc.set('fuel', LBC_FUEL[v.fuel]!);
  if (v.gearbox) lbc.set('gearbox', v.gearbox === 'manual' ? '1' : '2');

  const lc = new URLSearchParams({
    makesModelsCommercialNames: `${upper(v.make)}::${upper(v.model)}`,
  });
  if (priceMax) lc.set('priceMax', String(priceMax));
  if (kmMax) lc.set('mileageMax', String(kmMax));
  if (yMin) {
    lc.set('yearMin', String(yMin));
    lc.set('yearMax', String(yMax));
  }
  if (v.fuel && LC_FUEL[v.fuel]) lc.set('energies', LC_FUEL[v.fuel]!);
  if (v.gearbox) lc.set('gearbox', v.gearbox === 'manual' ? 'MANUAL' : 'AUTO');

  const as = new URLSearchParams({ cy: 'F', sort: 'price', desc: '0' });
  if (priceMax) as.set('priceto', String(priceMax));
  if (kmMax) as.set('kmto', String(kmMax));
  if (yMin) {
    as.set('fregfrom', String(yMin));
    as.set('fregto', String(yMax));
  }
  if (v.fuel && AS_FUEL[v.fuel]) as.set('fuel', AS_FUEL[v.fuel]!);
  if (v.gearbox) as.set('gear', v.gearbox === 'manual' ? 'M' : 'A');

  return {
    criteria,
    links: [
      { site: 'leboncoin', label: 'Leboncoin', url: `https://www.leboncoin.fr/c/voitures?${lbc}` },
      { site: 'lacentrale', label: 'La Centrale', url: `https://www.lacentrale.fr/listing?${lc}` },
      {
        site: 'autoscout24',
        label: 'AutoScout24',
        url: `https://www.autoscout24.fr/lst/${slug(v.make)}/${slug(v.model)}?${as}`,
      },
    ],
  };
}
