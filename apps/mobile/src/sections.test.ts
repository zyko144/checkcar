import { describe, expect, it } from 'vitest';
import { SECTIONS } from './sections';

describe('sections mobiles', () => {
  it('les tuiles de l’accueil (hors analyse, route dédiée) existent', () => {
    for (const k of ['visits', 'compare', 'knowledge']) expect(SECTIONS[k]).toBeDefined();
  });
  it('chaque section indique sa phase de livraison', () => {
    for (const s of Object.values(SECTIONS)) expect(s.phase).toBeGreaterThan(2);
  });
});
