import { afterEach, describe, expect, it, vi } from 'vitest';
import { getVisionExtractor } from './vision';

afterEach(() => vi.unstubAllEnvs());

describe('getVisionExtractor', () => {
  it('sans clé : fonctionnalité désactivée, jamais simulée', () => {
    vi.stubEnv('OPENAI_API_KEY', '');
    vi.stubEnv('AI_PROVIDER', '');
    expect(getVisionExtractor()).toBeNull();
  });
  it('AI_PROVIDER=none désactive même avec une clé', () => {
    vi.stubEnv('OPENAI_API_KEY', 'sk-test');
    vi.stubEnv('AI_PROVIDER', 'none');
    expect(getVisionExtractor()).toBeNull();
  });
  it('clé présente : OpenAI avec modèle configurable', () => {
    vi.stubEnv('OPENAI_API_KEY', 'sk-test');
    vi.stubEnv('AI_PROVIDER', 'openai');
    vi.stubEnv('OPENAI_MODEL', 'mon-modele');
    expect(getVisionExtractor()).toMatchObject({ provider: 'openai', model: 'mon-modele' });
  });
});
