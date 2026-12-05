import { describe, expect, it } from 'vitest';
import { renderEmail, unsubscribeToken, verifyUnsubscribe } from './email';

describe('e-mails', () => {
  it('lien de désinscription signé, vérifié en temps constant', () => {
    const t = unsubscribeToken('u1', 's');
    expect(verifyUnsubscribe('u1', t, 's')).toBe(true);
    expect(verifyUnsubscribe('u2', t, 's')).toBe(false);
    expect(verifyUnsubscribe('u1', 'faux', 's')).toBe(false);
  });
  it('contenu échappé, lien de désinscription seulement si fourni', () => {
    const m = renderEmail('invitation', {
      org: '<script>x</script>',
      url: 'https://x.fr/invite/abc',
    });
    expect(m.html).not.toContain('<script>');
    expect(m.html).not.toContain('Ne plus recevoir');
    expect(renderEmail('welcome', {}, 'https://x.fr/unsub').html).toContain('Ne plus recevoir');
  });
});
