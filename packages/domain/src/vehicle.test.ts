import { describe, expect, it } from 'vitest';
import {
  caseCompleteness,
  caseTitle,
  formatCaseValue,
  normalizeListingUrl,
  parseListingText,
  pickListingAdapter,
} from './vehicle';

describe('caseCompleteness', () => {
  it('dossier vide : incomplet, champs requis listés', () => {
    const c = caseCompleteness({});
    expect(c.percent).toBe(0);
    expect(c.level).toBe('low');
    expect(c.missingRequired).toEqual(['make', 'model', 'year', 'mileage_km', 'price_eur']);
  });
  it('une valeur inconnue ne fait jamais monter le score', () => {
    const a = caseCompleteness({ make: 'Peugeot' });
    const b = caseCompleteness({ make: 'Peugeot', engine: null, fuel: undefined, trim: '  ' });
    expect(b.percent).toBe(a.percent);
  });
  it('dossier complet avec photo : 100 %', () => {
    const full = {
      make: 'a',
      model: 'b',
      generation: 'c',
      year: 2020,
      first_registration_date: '2020-01-01',
      trim: 'd',
      engine: 'e',
      fuel: 'diesel' as const,
      power_hp: 110,
      gearbox: 'manual' as const,
      mileage_km: 1,
      price_eur: 1,
      seller_type: 'private' as const,
      source_url: 'https://x.fr',
    };
    expect(caseCompleteness(full, 1)).toMatchObject({ percent: 100, level: 'high', missing: [] });
    expect(caseCompleteness(full, 0).percent).toBeLessThan(100);
  });
});

describe('affichage', () => {
  it('titre sans invention', () => {
    expect(caseTitle({})).toBe('Véhicule sans nom');
    expect(caseTitle({ make: 'BMW', model: 'Série 1', year: 2020 })).toBe('BMW Série 1 · 2020');
  });
  it('valeur absente → « À confirmer »', () => {
    expect(formatCaseValue('engine', null)).toBe('À confirmer');
    expect(formatCaseValue('fuel', 'diesel')).toBe('Diesel');
  });
});

describe('import d’annonce', () => {
  it('normalise l’URL et retire le suivi', () => {
    expect(normalizeListingUrl('www.leboncoin.fr/voitures/123.htm?utm_source=x#top')).toEqual({
      url: 'https://www.leboncoin.fr/voitures/123.htm',
      domain: 'leboncoin.fr',
    });
    expect(normalizeListingUrl('pas une url')).toBeNull();
    expect(normalizeListingUrl('javascript:alert(1)')).toBeNull();
  });
  it('sans fournisseur autorisé : simple référence d’URL', () => {
    expect(pickListingAdapter('leboncoin.fr', []).key).toBe('url-reference');
    expect(
      pickListingAdapter('leboncoin.fr', [
        { key: 'lbc', kind: 'authorized-provider', status: 'disabled', domains: ['leboncoin.fr'] },
      ]).key,
    ).toBe('url-reference');
  });
  it('fournisseur autorisé actif utilisé pour son domaine', () => {
    expect(
      pickListingAdapter('pro.exemple.fr', [
        { key: 'ex', kind: 'authorized-provider', status: 'active', domains: ['exemple.fr'] },
      ]).key,
    ).toBe('ex');
  });
  it('détecte les champs évidents dans un texte collé', () => {
    const r = parseListingText(
      'Peugeot 308 1.5 BlueHDi 130 ch EAT8 — 2019 — 72 500 km — 14 990 € — vendue par un particulier',
    );
    expect(r).toMatchObject({
      mileage_km: 72500,
      price_eur: 14990,
      year: 2019,
      power_hp: 130,
      fuel: 'diesel',
      gearbox: 'automatic',
      seller_type: 'private',
    });
    expect(r).not.toHaveProperty('make');
  });
  it('ne renvoie rien sur un texte sans information', () => {
    expect(parseListingText('Très belle voiture, à voir rapidement')).toEqual({});
  });
});
