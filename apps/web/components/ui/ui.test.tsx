import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { Button } from './button';
import { Badge, EmptyState, Table } from './display';

describe('UI', () => {
  it('Button en chargement est désactivé et signalé', () => {
    const html = renderToStaticMarkup(<Button loading>Envoyer</Button>);
    expect(html).toContain('disabled');
    expect(html).toContain('aria-busy="true"');
  });
  it('Badge porte un libellé texte (pas seulement une couleur)', () => {
    expect(renderToStaticMarkup(<Badge tone="warning">À vérifier</Badge>)).toContain('À vérifier');
  });
  it('Table vide affiche le message d’état vide', () => {
    expect(
      renderToStaticMarkup(<Table caption="t" head={['A']} rows={[]} empty="Rien" />),
    ).toContain('Rien');
  });
  it('EmptyState affiche titre et description', () => {
    const html = renderToStaticMarkup(
      <EmptyState title="Vide" description="Ajoutez un véhicule" />,
    );
    expect(html).toContain('Vide');
    expect(html).toContain('Ajoutez un véhicule');
  });
});
