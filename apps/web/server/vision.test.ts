import { describe, expect, it } from 'vitest';
import { getVisionExtractors } from './vision';

const env = (e: Record<string, string>) => e as unknown as NodeJS.ProcessEnv;

describe('getVisionExtractors', () => {
  it('sans clé : fonctionnalité désactivée, jamais simulée', () => {
    expect(getVisionExtractors(env({}))).toEqual([]);
  });
  it('AI_PROVIDER=none désactive même avec des clés', () => {
    expect(getVisionExtractors(env({ GEMINI_API_KEY: 'k', AI_PROVIDER: 'none' }))).toEqual([]);
  });
  it('ordre par défaut : Gemini puis Groq (repli gratuit)', () => {
    expect(
      getVisionExtractors(env({ GROQ_API_KEY: 'g', GEMINI_API_KEY: 'k' })).map((x) => x.provider),
    ).toEqual(['gemini', 'groq']);
  });
  it('plusieurs clés dans une variable : une tentative par clé, dans l’ordre', () => {
    const r = getVisionExtractors(env({ GEMINI_API_KEY: 'k1, k2\nk3', GROQ_API_KEY: 'g' }));
    expect(r.map((x) => x.provider)).toEqual(['gemini', 'gemini', 'gemini', 'groq']);
  });
  it('ordre et modèle configurables', () => {
    const r = getVisionExtractors(
      env({ GROQ_API_KEY: 'g', GEMINI_API_KEY: 'k', AI_PROVIDER: 'groq', GROQ_MODEL: 'autre' }),
    );
    expect(r).toHaveLength(1);
    expect(r[0]).toMatchObject({ provider: 'groq', model: 'autre', maxImages: 3 });
  });
});
