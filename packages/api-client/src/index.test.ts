import { describe, expect, it } from 'vitest';
import { fieldProvenance, uploadCasePhoto } from './index';

const detail = (c: Record<string, unknown>, sources = {}) => ({ case: c as never, sources });

describe('fieldProvenance', () => {
  it('valeur absente = inconnu, même avec une ancienne provenance', () => {
    expect(
      fieldProvenance(detail({ engine: null }, { engine: { source_type: 'document' } }), 'engine'),
    ).toBe('unknown');
  });
  it('reprend la provenance enregistrée', () => {
    expect(
      fieldProvenance(
        detail({ price_eur: 1 }, { price_eur: { source_type: 'external_source' } }),
        'price_eur',
      ),
    ).toBe('external_source');
  });
});

describe('uploadCasePhoto', () => {
  const sb = {} as never;
  it('refuse un type non autorisé avant tout envoi', async () => {
    await expect(uploadCasePhoto(sb, 'c', new Blob(['x']), 'image/gif')).rejects.toMatchObject({
      code: 'photo_type',
    });
  });
  it('refuse un fichier trop lourd avant tout envoi', async () => {
    await expect(
      uploadCasePhoto(sb, 'c', new ArrayBuffer(11 * 1024 * 1024), 'image/jpeg'),
    ).rejects.toMatchObject({ code: 'photo_too_large' });
  });
});
