import { describe, expect, it } from 'vitest';
import { compareHistovec } from './histovec';

const now = new Date('2026-12-05T00:00:00Z');
const by = (r: ReturnType<typeof compareHistovec>, k: string) => r.find((x) => x.key === k)!;

describe('comparaison annonce / HistoVec', () => {
  it('rapport vide : tout reste inconnu, rien de rassurant', () => {
    const r = compareHistovec({ mileage_km: 80000 }, {}, now);
    for (const k of ['registration', 'mileage', 'ct', 'gage', 'opposition', 'stolen', 'claims'])
      expect(by(r, k).status).toBe('unknown');
  });
  it('kilométrage qui baisse entre deux contrôles : alerte', () => {
    const r = compareHistovec(
      {},
      {
        mileage_history: [
          { date: '2022-01-01', km: 90000 },
          { date: '2024-01-01', km: 70000 },
        ],
      },
      now,
    );
    expect(by(r, 'mileage').status).toBe('danger');
  });
  it('annonce sous le dernier relevé : alerte', () => {
    const r = compareHistovec(
      { mileage_km: 60000 },
      { mileage_history: [{ date: '2025-06-01', km: 75000 }] },
      now,
    );
    expect(by(r, 'mileage').status).toBe('danger');
  });
  it('relevés cohérents : ok', () => {
    const r = compareHistovec(
      { mileage_km: 95000 },
      {
        mileage_history: [
          { date: '2023-01-01', km: 60000 },
          { date: '2025-01-01', km: 90000 },
        ],
      },
      now,
    );
    expect(by(r, 'mileage').status).toBe('ok');
  });
  it('date de première immatriculation différente : alerte', () => {
    expect(
      by(
        compareHistovec(
          { first_registration_date: '2019-03-01' },
          { first_registration_date: '2018-03-01' },
          now,
        ),
        'registration',
      ).status,
    ).toBe('danger');
  });
  it('gage ou vol : alerte ; absence : ok', () => {
    const r = compareHistovec({}, { has_gage: true, stolen: false }, now);
    expect(by(r, 'gage').status).toBe('danger');
    expect(by(r, 'stolen').status).toBe('ok');
  });
  it('CT de plus de 6 mois sur une voiture de plus de 4 ans : à signaler', () => {
    const r = compareHistovec(
      {},
      {
        first_registration_date: '2015-01-01',
        last_ct_date: '2025-01-10',
        last_ct_result: 'favorable',
      },
      now,
    );
    expect(by(r, 'ct').status).toBe('warning');
  });
  it('sinistres déclarés : à vérifier', () =>
    expect(by(compareHistovec({}, { claims_count: 2 }, now), 'claims').status).toBe('warning'));
  it('énergie différente : à vérifier', () =>
    expect(by(compareHistovec({ fuel: 'diesel' }, { fuel: 'Essence' }, now), 'fuel').status).toBe(
      'warning',
    ));
});
