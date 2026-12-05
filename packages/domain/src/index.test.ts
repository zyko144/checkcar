import { describe, expect, it } from 'vitest';
import { canOrg, ORG_ACTIONS, ORG_ROLES, PROVENANCE, PROVENANCE_LABEL } from './index';

describe('canOrg', () => {
  it('viewer ne peut rien modifier', () => {
    for (const a of ORG_ACTIONS.filter((x) => x !== 'case.read'))
      expect(canOrg('viewer', a)).toBe(false);
  });
  it('seller modifie seulement les dossiers affectés', () => {
    expect(canOrg('seller', 'case.update')).toBe(false);
    expect(canOrg('seller', 'case.update', { isAssigned: true })).toBe(true);
    expect(canOrg('seller', 'members.manage', { isAssigned: true })).toBe(false);
  });
  it('seul owner supprime l’organisation', () => {
    expect(ORG_ROLES.filter((r) => canOrg(r, 'org.delete'))).toEqual(['owner']);
  });
  it('tous les rôles lisent les dossiers', () => {
    for (const r of ORG_ROLES) expect(canOrg(r, 'case.read')).toBe(true);
  });
});

describe('provenance', () => {
  it('chaque provenance a un libellé', () => {
    for (const p of PROVENANCE) expect(PROVENANCE_LABEL[p]).toBeTruthy();
  });
});

import { errorMessage } from './index';

describe('errorMessage', () => {
  it('traduit les codes Supabase Auth', () => {
    expect(
      errorMessage({ code: 'invalid_credentials', message: 'Invalid login credentials' }),
    ).toMatch(/incorrect/);
  });
  it('traduit les erreurs levées par nos fonctions SQL', () => {
    expect(errorMessage({ code: '42501', message: 'forbidden' })).toMatch(/droits/);
    expect(errorMessage({ code: 'P0001', message: 'last_owner' })).toMatch(/propriétaire/);
  });
  it('détecte les erreurs réseau', () => {
    expect(errorMessage(new TypeError('Failed to fetch'))).toMatch(/réseau/);
  });
  it('ne divulgue jamais le message technique brut', () => {
    expect(errorMessage({ message: 'relation "x" does not exist' })).toBe(
      'Une erreur est survenue. Réessayez.',
    );
  });
});

import { siretValid } from './index';
describe('SIRET', () => {
  it('clé de contrôle', () => {
    expect(siretValid('73282932000074')).toBe(true);
    expect(siretValid('12345678901234')).toBe(false);
    expect(siretValid('35600000000001')).toBe(true);
    expect(siretValid('7328293200007')).toBe(false);
  });
});
