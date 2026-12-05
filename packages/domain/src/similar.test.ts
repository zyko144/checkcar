import { describe, expect, it } from 'vitest';
import { similarSearch } from './similar';

describe('annonces similaires', () => {
  it('rien sans marque et modèle', () => expect(similarSearch({ make: 'Peugeot' })).toBeNull());
  it('liens pré-remplis : moins cher, km et année proches, même carburant/boîte', () => {
    const r = similarSearch({
      make: 'Peugeot',
      model: '308',
      engine: '1.2 PureTech 130',
      year: 2019,
      mileage_km: 72000,
      price_eur: 14990,
      fuel: 'petrol',
      gearbox: 'manual',
    })!;
    const [lbc, lc, as] = r.links.map((l) => new URL(l.url));
    expect(lbc!.searchParams.get('u_car_model')).toBe('PEUGEOT_308');
    expect(lbc!.searchParams.get('price')).toBe('min-14840');
    expect(lbc!.searchParams.get('regdate')).toBe('2018-2020');
    expect(lbc!.searchParams.get('text')).toBe('1.2 PureTech 130');
    expect(lc!.searchParams.get('makesModelsCommercialNames')).toBe('PEUGEOT::308');
    expect(lc!.searchParams.get('mileageMax')).toBe('85000');
    expect(as!.pathname).toBe('/lst/peugeot/308');
    expect(as!.searchParams.get('gear')).toBe('M');
    expect(r.criteria.some((c) => /^moins de 14\s840 €$/u.test(c))).toBe(true);
  });
  it('accents et espaces dans les noms', () => {
    const r = similarSearch({ make: 'Citroën', model: 'C4 Picasso' })!;
    expect(r.links[2]!.url).toContain('/lst/citroen/c4-picasso');
    expect(new URL(r.links[1]!.url).searchParams.get('makesModelsCommercialNames')).toBe(
      'CITROEN::C4 PICASSO',
    );
  });
});
