import { describe, expect, it } from 'vitest';
import { redact } from './log';

describe('journaux', () => {
  it('masque les clés sensibles et tronque', () => {
    const r = redact({
      provider: 'gemini',
      apiKey: 'sk_x',
      token: 't',
      email: 'a@b.fr',
      note: 'x'.repeat(500),
    });
    expect(r).toMatchObject({
      provider: 'gemini',
      apiKey: '[masqué]',
      token: '[masqué]',
      email: '[masqué]',
    });
    expect((r.note as string).length).toBe(200);
  });
});
