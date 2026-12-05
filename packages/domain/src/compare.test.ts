import { describe, expect, it } from 'vitest';
import { bestByCriterion, rankCases, type CompareRow } from './compare';

const rows: CompareRow[] = [
  {
    id: 'a',
    title: 'A',
    price_eur: 10000,
    mileage_km: 90000,
    year: 2017,
    completeness: 80,
    documentTypes: ['invoice'],
  },
  {
    id: 'b',
    title: 'B',
    price_eur: 12000,
    mileage_km: 50000,
    year: 2019,
    completeness: 60,
    documentTypes: [],
  },
  {
    id: 'c',
    title: 'C',
    price_eur: null,
    mileage_km: 70000,
    year: 2019,
    completeness: 40,
    documentTypes: ['technical_inspection', 'invoice'],
  },
];

describe('comparateur', () => {
  it('meilleur par critère parmi les valeurs connues, égalités et manques gérés', () => {
    expect(bestByCriterion(rows, 'price_eur')).toEqual(['a']);
    expect(bestByCriterion(rows, 'year')).toEqual(['b', 'c']);
    expect(bestByCriterion(rows, 'documents')).toEqual(['c']);
    expect(bestByCriterion([rows[0]!, { ...rows[1]!, price_eur: 10000 }], 'price_eur')).toEqual([]);
    expect(bestByCriterion([rows[0]!, rows[2]!], 'price_eur')).toBeNull();
  });
  it('pas de classement si une donnée choisie est inconnue', () => {
    const r = rankCases(rows, { price_eur: 2, mileage_km: 1 });
    expect(r.status).toBe('unavailable');
    if (r.status === 'unavailable')
      expect(r.missing).toEqual([{ id: 'c', title: 'C', criteria: ['price_eur'] }]);
  });
  it('classement pondéré transparent quand les données sont complètes', () => {
    const r = rankCases(rows.slice(0, 2), { price_eur: 1, mileage_km: 1 });
    expect(r.status).toBe('ok');
    if (r.status === 'ok') {
      expect(r.scores.map((s) => s.score)).toEqual([50, 50]);
      expect(r.weights).toEqual({ price_eur: 1, mileage_km: 1 });
      expect(r.limits.length).toBeGreaterThan(0);
    }
    const r2 = rankCases(rows.slice(0, 2), { mileage_km: 3, price_eur: 1 });
    expect(r2.status === 'ok' && r2.scores[0]!.id).toBe('b');
  });
});
