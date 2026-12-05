import { describe, expect, it } from 'vitest';
import { cleanPhotoInspection } from './photo-inspection';

describe('inspection visuelle', () => {
  it('rejette ce qui est mal formé ou rattaché à une photo inexistante', () => {
    const r = cleanPhotoInspection(
      {
        damages: [
          {
            photo: 1,
            type: 'rayure',
            zone: 'aile avant gauche',
            description: 'Rayure fine sur 10 cm',
            confidence: 'moyenne',
          },
          { photo: 5, type: 'bosse', zone: 'porte', description: 'x', confidence: 'elevee' },
          {
            photo: 2,
            type: 'inventé',
            zone: 'capot',
            description: 'Teinte différente',
            confidence: 'certaine',
          },
          'texte libre',
        ],
        equipment_visible: [
          { name: 'GPS', photo: 2 },
          { name: '', photo: 1 },
        ],
        declared_not_visible: ['Toit ouvrant', 'Toit ouvrant', 42],
        photo_notes: ['Photos de nuit'],
      },
      2,
      true,
    );
    expect(r.damages).toHaveLength(2);
    expect(r.damages[1]).toMatchObject({ type: 'autre', confidence: 'faible' });
    expect(r.equipment_visible).toEqual([{ name: 'GPS', photo: 2 }]);
    expect(r.declared_not_visible).toEqual(['Toit ouvrant']);
  });
  it('pas de comparaison des options sans liste fournie ; entrée invalide = vide', () => {
    expect(
      cleanPhotoInspection(
        { declared_not_visible: ['GPS'], visible_not_declared: ['Clim'] },
        3,
        false,
      ),
    ).toMatchObject({ declared_not_visible: [], visible_not_declared: [] });
    expect(cleanPhotoInspection('n’importe quoi', 3, true).damages).toEqual([]);
  });
});
