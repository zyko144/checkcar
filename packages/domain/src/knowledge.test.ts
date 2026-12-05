import { describe, expect, it } from 'vitest';
import { needsRevalidation, scopeLabel } from './knowledge';

describe('base de connaissances', () => {
  it('revalidation après 18 mois ou sans date', () => {
    const now = new Date('2026-12-05');
    expect(needsRevalidation('2026-01-01', now)).toBe(false);
    expect(needsRevalidation('2025-01-01', now)).toBe(true);
    expect(needsRevalidation(null, now)).toBe(true);
  });
  it('libellé de portée', () => {
    expect(
      scopeLabel({
        make: 'Peugeot',
        model: '308',
        engine_code: 'EB2',
        year_from: 2014,
        year_to: 2022,
      }),
    ).toBe('Peugeot 308 · EB2 · 2014–2022');
    expect(scopeLabel({ make: 'Renault' })).toBe('Renault');
  });
});
