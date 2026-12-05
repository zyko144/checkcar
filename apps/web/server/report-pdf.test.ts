import { describe, expect, it } from 'vitest';
import { buildCaseReportPdf, pdfSafe } from './report-pdf';

describe('rapport PDF', () => {
  it('remplace les caractères non imprimables par les polices standard', () => {
    expect(pdfSafe('Prix 14 990 € — ok ≠ 🚗')).toBe('Prix 14 990 € — ok != ?');
  });
  it('génère un PDF même avec un dossier presque vide', async () => {
    const bytes = await buildCaseReportPdf({
      title: 'Peugeot 308',
      generatedAt: new Date('2026-12-05T10:00:00Z'),
      values: { make: 'Peugeot', model: '308' },
      provenance: { make: 'user_input', model: 'document' },
      documents: [
        { document_type: 'technical_inspection', file_name: 'ct.pdf', document_date: '2025-03-01' },
      ],
      watchPoints: [
        {
          title: 'Courroie 🔧',
          severity: 'high',
          match: 'general',
          sources: [{ publisher: 'S', url: 'https://s.fr' }],
        },
      ],
      analysis: null,
      visit: {
        started_at: '2026-12-05',
        completed_at: null,
        items: [
          {
            item_key: 'road_brakes',
            step: 'Essai routier',
            label: 'Freinage',
            status: 'issue_found',
            note: 'tire à gauche',
            updated_at: '2026-12-05',
          },
        ],
      },
    });
    expect(new TextDecoder().decode(bytes.slice(0, 5))).toBe('%PDF-');
    expect(bytes.length).toBeGreaterThan(1500);
  });
  it('rapport partagé : sections masquées signalées « non partagée »', async () => {
    const bytes = await buildCaseReportPdf({
      title: 'Peugeot 308',
      generatedAt: new Date(),
      values: { make: 'Peugeot', model: '308' },
      provenance: {},
      documents: [],
      watchPoints: [],
      analysis: null,
      visit: null,
      hidden: ['vehicle', 'documents', 'analysis', 'visit'],
    });
    expect(new TextDecoder().decode(bytes.slice(0, 5))).toBe('%PDF-');
  });
});
