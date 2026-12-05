import { describe, expect, it } from 'vitest';
import { CSV_TEMPLATE, parseCaseCsv, splitCsv } from './csv';

describe('import CSV', () => {
  it('le modèle fourni s’importe tel quel', () => {
    const r = parseCaseCsv(CSV_TEMPLATE);
    expect(r.errors).toEqual([]);
    expect(r.rows[0]!.values).toMatchObject({
      make: 'Peugeot',
      model: '308',
      year: 2019,
      fuel: 'petrol',
      gearbox: 'manual',
      mileage_km: 72000,
    });
  });
  it('séparateur virgule, guillemets, nombres avec espaces, date FR, colonnes inconnues', () => {
    const r = parseCaseCsv(
      'Marque,Modèle,Prix,kilometrage,mise_en_circulation,couleur\n"Renault","Clio, V","12 500 €","98 000 km",15/03/2018,rouge\n',
    );
    expect(r.unknownColumns).toEqual(['couleur']);
    expect(r.rows[0]!.values).toMatchObject({
      make: 'Renault',
      model: 'Clio, V',
      price_eur: 12500,
      mileage_km: 98000,
      first_registration_date: '2018-03-15',
    });
  });
  it('erreurs ligne par ligne, rien d’inventé', () => {
    const r = parseCaseCsv(
      'marque;modele;annee;carburant\nPeugeot;208;1800;essence\n;308;2019;\nToyota;Yaris;2020;vapeur\n',
    );
    expect(r.rows).toHaveLength(0);
    expect(r.errors.map((e) => e.line)).toEqual([2, 3, 4]);
  });
  it('colonnes obligatoires', () => {
    expect(parseCaseCsv('prix\n1000\n').errors[0]!.message).toMatch(/marque/);
    expect(splitCsv('a;b\r\n1;"x""y"\r\n')).toEqual([
      ['a', 'b'],
      ['1', 'x"y'],
    ]);
  });
});
