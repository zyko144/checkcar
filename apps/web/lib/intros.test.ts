import { describe, expect, it } from 'vitest';
import { INTROS, introSegments } from './intros';
import { APP_SECTIONS, PRO_SECTIONS } from './nav';

describe('présentations des sections', () => {
  it('chaque section du menu a sa présentation', () => {
    const paths = [
      ...APP_SECTIONS.map((s) => `/${s.slug}`),
      ...PRO_SECTIONS.map((s) => `/pro${s.slug ? `/${s.slug}` : ''}`),
    ];
    expect(paths.filter((p) => !INTROS[p])).toEqual([]);
  });
  it('les mots entre ** sont mis en avant', () => {
    expect(introSegments('Le **kilométrage** et le **gage**.')).toEqual([
      { text: 'Le ', strong: false },
      { text: 'kilométrage', strong: true },
      { text: ' et le ', strong: false },
      { text: 'gage', strong: true },
      { text: '.', strong: false },
    ]);
  });
});
