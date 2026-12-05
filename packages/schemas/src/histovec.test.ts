import { describe, expect, it } from 'vitest';
import { cleanHistovec, histovecSchema } from './histovec';

describe('HistoVec', () => {
  it('garde les champs valides, met à « inconnu » le reste', () => {
    const h = cleanHistovec({
      owners_count: 2,
      has_gage: 'peut-être',
      first_registration_date: '2019-04-02',
      claims_count: -1,
      mileage_history: [
        { date: '2023-05-01', km: 60000 },
        { date: 'x', km: 1 },
      ],
    });
    expect(h).toMatchObject({
      owners_count: 2,
      has_gage: null,
      first_registration_date: '2019-04-02',
      claims_count: null,
    });
    expect(h.mileage_history).toEqual([{ date: '2023-05-01', km: 60000 }]);
  });
  it('sortie illisible : tout inconnu', () =>
    expect(cleanHistovec('blabla')).toMatchObject({ owners_count: null, mileage_history: [] }));
  it('formulaire : chaînes converties', () =>
    expect(histovecSchema.parse({ owners_count: '3', has_opposition: 'false' })).toMatchObject({
      owners_count: 3,
      has_opposition: false,
    }));
});
