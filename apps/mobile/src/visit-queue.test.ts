import { describe, expect, it } from 'vitest';
import { isNetworkError, mergeOp, type QueuedVisitOp } from './visit-queue';

const op = (p: Partial<QueuedVisitOp>): QueuedVisitOp => ({
  itemId: 'a',
  caseId: 'c',
  status: 'checked_ok',
  note: null,
  photoPath: null,
  at: '1',
  ...p,
});

describe('file hors ligne des visites', () => {
  it('garde la dernière réponse par point de contrôle', () => {
    const q = mergeOp(
      mergeOp([], op({ status: 'issue_found' })),
      op({ status: 'checked_ok', at: '2' }),
    );
    expect(q).toHaveLength(1);
    expect(q[0]).toMatchObject({ status: 'checked_ok', at: '2' });
  });
  it('conserve une photo locale non envoyée quand la note change', () => {
    const q = mergeOp(mergeOp([], op({ localPhoto: 'file://p.jpg' })), op({ note: 'rayure' }));
    expect(q[0]).toMatchObject({ note: 'rayure', localPhoto: 'file://p.jpg' });
  });
  it('points différents : deux opérations', () =>
    expect(mergeOp([op({})], op({ itemId: 'b' }))).toHaveLength(2));
  it('reconnaît les erreurs réseau, pas les refus serveur', () => {
    expect(isNetworkError(new TypeError('Network request failed'))).toBe(true);
    expect(isNetworkError(new Error('forbidden'))).toBe(false);
  });
});
