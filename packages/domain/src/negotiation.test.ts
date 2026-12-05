import { describe, expect, it } from 'vitest';
import { negotiationPlan } from './negotiation';

describe('plan de négociation', () => {
  it('aucun chiffre sans au moins 3 annonces comparables', () => {
    expect(negotiationPlan(2500, [1800, 2000])).toBeNull();
  });
  it('quartiles des comparables, bornés par le prix affiché', () => {
    const p = negotiationPlan(2500, [1200, 1600, 1800, 2000, 2400])!;
    expect(p).toMatchObject({
      low: 1200,
      median: 1800,
      high: 2400,
      firstOffer: 1600,
      max: 1800,
      verdict: 'above',
    });
    expect(p.zone[0]).toBeLessThanOrEqual(p.zone[1]);
    expect(p.position).toBe(1);
  });
  it('prix affiché déjà bas : maximum = prix affiché, verdict « below »', () => {
    const p = negotiationPlan(1300, [1500, 1800, 2000, 2200])!;
    expect(p.max).toBe(1300);
    expect(p.firstOffer).toBeLessThanOrEqual(1300);
    expect(p.verdict).toBe('below');
  });
  it('valeurs aberrantes ignorées', () => {
    expect(negotiationPlan(2000, [5, -1, Number.NaN, 1900, 2100])).toBeNull();
  });
});

import { negotiationStrategy } from './negotiation';
describe('stratégie de négociation', () => {
  it('sans prix affiché : rien', () => expect(negotiationStrategy(null, [])).toBeNull());
  it('marge selon les arguments, bornée 3–15 %', () => {
    expect(negotiationStrategy(10000, [])!.discountPct).toBe(3);
    const s = negotiationStrategy(10000, [
      { strength: 'strong' },
      { strength: 'strong' },
      { strength: 'medium' },
    ])!;
    expect(s).toMatchObject({
      discountPct: 10,
      firstOffer: 8600,
      zone: [9000, 9500],
      basis: 'arguments',
    });
    expect(s.max).toBeLessThan(10000);
    expect(negotiationStrategy(10000, Array(10).fill({ strength: 'strong' }))!.discountPct).toBe(
      15,
    );
  });
  it('annonces comparables prioritaires', () => {
    expect(negotiationStrategy(2500, [], [1200, 1600, 1800, 2000, 2400])!.basis).toBe(
      'comparables',
    );
  });
});
