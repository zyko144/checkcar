import { describe, expect, it } from 'vitest';
import { isProtectedPath, safeNext } from './config';

describe('safeNext', () => {
  it('accepte un chemin interne', () => expect(safeNext('/pro/team')).toBe('/pro/team'));
  it.each(['https://evil.fr', '//evil.fr', '/\\evil.fr', '', null, undefined])('refuse %s', (v) => {
    expect(safeNext(v)).toBe('/dashboard');
  });
});

describe('isProtectedPath', () => {
  it('protège l’espace connecté et pro', () => {
    expect(isProtectedPath('/dashboard')).toBe(true);
    expect(isProtectedPath('/pro/team')).toBe(true);
  });
  it('laisse publiques les pages d’accueil, d’auth et d’invitation', () => {
    for (const p of ['/', '/login', '/signup', '/invite/abc', '/auth/callback', '/professionnels'])
      expect(isProtectedPath(p)).toBe(false);
  });
});
