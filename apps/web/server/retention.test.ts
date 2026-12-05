import { describe, expect, it } from 'vitest';
import { retentionAction } from './retention';

const now = Date.parse('2030-01-01T00:00:00Z');
const daysAgo = (d: number) => new Date(now - d * 864e5).toISOString();

describe('conservation des comptes inactifs', () => {
  it('actif récemment : rien', () =>
    expect(
      retentionAction(
        { id: 'a', created_at: daysAgo(2000), last_sign_in_at: daysAgo(10) },
        null,
        false,
        now,
      ),
    ).toBe('none'));
  it('inactif depuis plus de 3 ans : prévenu', () =>
    expect(
      retentionAction(
        { id: 'a', created_at: daysAgo(2000), last_sign_in_at: daysAgo(1100) },
        null,
        false,
        now,
      ),
    ).toBe('warn'));
  it('jamais connecté : la date de création compte', () =>
    expect(
      retentionAction(
        { id: 'a', created_at: daysAgo(1100), last_sign_in_at: null },
        null,
        false,
        now,
      ),
    ).toBe('warn'));
  it('prévenu depuis moins de 30 jours : attente', () =>
    expect(
      retentionAction(
        { id: 'a', created_at: daysAgo(2000), last_sign_in_at: daysAgo(1100) },
        daysAgo(10),
        false,
        now,
      ),
    ).toBe('none'));
  it('prévenu depuis 30 jours sans connexion : supprimé', () =>
    expect(
      retentionAction(
        { id: 'a', created_at: daysAgo(2000), last_sign_in_at: daysAgo(1130) },
        daysAgo(30),
        false,
        now,
      ),
    ).toBe('delete'));
  it('reconnecté après la prévenance : annulée', () =>
    expect(
      retentionAction(
        { id: 'a', created_at: daysAgo(2000), last_sign_in_at: daysAgo(5) },
        daysAgo(20),
        false,
        now,
      ),
    ).toBe('clear'));
  it('staff ou abonné : jamais supprimé', () => {
    expect(
      retentionAction(
        { id: 'a', created_at: daysAgo(5000), last_sign_in_at: daysAgo(5000) },
        null,
        true,
        now,
      ),
    ).toBe('none');
    expect(
      retentionAction(
        { id: 'a', created_at: daysAgo(5000), last_sign_in_at: daysAgo(5000) },
        daysAgo(40),
        true,
        now,
      ),
    ).toBe('clear');
  });
});
