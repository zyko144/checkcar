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
  it('ordre par défaut : Groq puis Gemini', () => {
    expect(
      getVisionExtractors(env({ GROQ_API_KEY: 'g', GEMINI_API_KEY: 'k' })).map((x) => x.provider),
    ).toEqual(['groq', 'gemini', 'gemini', 'gemini']);
  });
  it('sans clé Groq : Gemini seul, comme avant', () => {
    expect(getVisionExtractors(env({ GEMINI_API_KEY: 'k' })).map((x) => x.provider)).toEqual([
      'gemini',
      'gemini',
      'gemini',
    ]);
  });
  it('plusieurs clés : chaque modèle rapide est essayé sur chaque clé, puis le repli', () => {
    const r = getVisionExtractors(env({ GEMINI_API_KEY: 'k1, k2', GROQ_API_KEY: 'g' }));
    expect(r.map((x) => x.model)).toEqual([
      expect.any(String),
      'gemini-3.1-flash-lite',
      'gemini-3.1-flash-lite',
      'gemini-2.5-flash-lite',
      'gemini-2.5-flash-lite',
      'gemini-flash-latest',
      'gemini-flash-latest',
    ]);
  });
  it('GEMINI_MODEL passe en premier', () => {
    expect(
      getVisionExtractors(env({ GEMINI_API_KEY: 'k', GEMINI_MODEL: 'mon-modele' }))[0]!.model,
    ).toBe('mon-modele');
  });
  it('ordre et modèle configurables', () => {
    const r = getVisionExtractors(
      env({ GROQ_API_KEY: 'g', GEMINI_API_KEY: 'k', AI_PROVIDER: 'groq', GROQ_MODEL: 'autre' }),
    );
    expect(r).toHaveLength(1);
    expect(r[0]).toMatchObject({ provider: 'groq', model: 'autre', maxImages: 3 });
  });
});
