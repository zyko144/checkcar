import { describe, expect, it } from 'vitest';
import {
  buildVisitItems,
  needsProfessionalAdvice,
  visitProgress,
  visitSteps,
  VISIT_TEMPLATE,
} from './inspection';

describe('visite', () => {
  it('ajoute les contrôles des fiches, sans doublon, avec la source', () => {
    const items = buildVisitItems([
      { id: 'abcdef12-0000', checks: ['Facture courroie', 'facture courroie ', ''] },
      { id: 'ffffffff-1111', checks: ['Bruit turbo'] },
    ]);
    const kb = items.filter((i) => i.step === 'Points de vigilance');
    expect(kb.map((i) => i.label)).toEqual(['Facture courroie', 'Bruit turbo']);
    expect(kb[0]).toMatchObject({ key: 'kb:abcdef12:0', source_ref: 'abcdef12-0000' });
    expect(new Set(items.map((i) => i.key)).size).toBe(items.length);
    expect(items.every((i) => /^[a-z0-9_:-]{1,80}$/.test(i.key))).toBe(true);
  });
  it('progression et étapes', () => {
    const items = VISIT_TEMPLATE.map((t, i) => ({
      item_key: t.key,
      step: t.step,
      status: i < 2 ? ('checked_ok' as const) : ('not_checked' as const),
    }));
    expect(visitProgress(items)).toMatchObject({
      done: 2,
      total: VISIT_TEMPLATE.length,
      issues: 0,
    });
    expect(visitSteps(items)[0]).toBe('Documents');
  });
  it('avis professionnel : point critique ou 3 problèmes', () => {
    expect(
      needsProfessionalAdvice([{ item_key: 'ext_body', step: 'x', status: 'issue_found' }]),
    ).toBe(false);
    expect(
      needsProfessionalAdvice([{ item_key: 'road_brakes', step: 'x', status: 'issue_found' }]),
    ).toBe(true);
    expect(
      needsProfessionalAdvice(
        ['a', 'b', 'c'].map((k) => ({ item_key: k, step: 'x', status: 'issue_found' as const })),
      ),
    ).toBe(true);
  });
});
