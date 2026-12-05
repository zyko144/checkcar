import { describe, expect, it } from 'vitest';
import {
  buildAnalysis,
  consistencyChecks,
  mergeAiEnrichment,
  type AnalysisKnowledge,
} from './analysis';

const now = new Date('2026-12-05');
const k = (over: Partial<AnalysisKnowledge> = {}): AnalysisKnowledge => ({
  id: 'k1',
  title: 'Fiche',
  severity: 'high',
  match: 'specific',
  questions: ['Courroie remplacée ?'],
  checks: ['Facture courroie'],
  sources: [{ url: 'https://s.fr', publisher: 'S', qualified: true }],
  ...over,
});
const full = {
  make: 'Peugeot',
  model: '308',
  year: 2019,
  engine: '1.2 PureTech 130',
  fuel: 'petrol' as const,
  gearbox: 'manual' as const,
  mileage_km: 72000,
  price_eur: 14990,
};

describe('analyse — 8 cas du cahier', () => {
  it('données complètes : véhicule identifié, points de vigilance sourcés, questions issues des fiches en tête', () => {
    const r = buildAnalysis({
      values: full,
      provenance: {},
      photoCount: 2,
      documentCount: 0,
      knowledge: [k()],
      now,
    });
    expect(r.vehicle_match.status).toBe('confirmed');
    expect(r.known_watch_points[0]).toMatchObject({
      applicability: 'confirmed',
      source_refs: [{ url: 'https://s.fr', publisher: 'S' }],
    });
    expect(r.questions_for_seller[0]).toBe('Courroie remplacée ?');
    expect(r.price_assessment.status).toBe('unavailable');
  });
  it('données insuffisantes : identification insuffisante, inconnus jamais positifs', () => {
    const r = buildAnalysis({
      values: { make: 'Peugeot' },
      provenance: {},
      photoCount: 0,
      documentCount: 0,
      knowledge: [],
      now,
    });
    expect(r.vehicle_match.status).toBe('insufficient_data');
    expect(r.listing_completeness.level).toBe('low');
    expect(r.consistency_checks.find((c) => c.id === 'mileage_per_year')?.status).toBe('unknown');
    expect(r.limitations.join(' ')).toMatch(/information insuffisante/);
    expect(r.provenance.model).toBe('unknown');
  });
  it('moteur inconnu : version à confirmer, fiche générale = « possible »', () => {
    const r = buildAnalysis({
      values: { ...full, engine: null },
      provenance: {},
      photoCount: 0,
      documentCount: 0,
      knowledge: [k({ match: 'general' })],
      now,
    });
    expect(r.vehicle_match.status).toBe('probable');
    expect(r.known_watch_points[0]?.applicability).toBe('possible');
    expect(r.consistency_checks.find((c) => c.id === 'engine_known')?.status).toBe('unknown');
  });
  it('informations contradictoires : année ≠ mise en circulation', () => {
    const c = consistencyChecks({ year: 2019, first_registration_date: '2015-03-01' }, now);
    expect(c.find((x) => x.id === 'year_vs_registration')).toMatchObject({
      status: 'inconsistent',
      evidence_refs: ['year', 'first_registration_date'],
    });
  });
  it('kilométrage atypique : élevé et très faible à vérifier', () => {
    expect(
      consistencyChecks({ year: 2024, mileage_km: 120000 }, now).find(
        (x) => x.id === 'mileage_per_year',
      )?.status,
    ).toBe('to_verify');
    expect(
      consistencyChecks({ year: 2016, mileage_km: 9000 }, now).find(
        (x) => x.id === 'mileage_per_year',
      )?.status,
    ).toBe('to_verify');
    expect(
      consistencyChecks({ year: 2019, mileage_km: 72000 }, now).find(
        (x) => x.id === 'mileage_per_year',
      )?.status,
    ).toBe('ok');
  });
  it('fiche sans source qualifiée ignorée (aucun fait non sourcé)', () => {
    const r = buildAnalysis({
      values: full,
      provenance: {},
      photoCount: 0,
      documentCount: 0,
      knowledge: [k({ sources: [{ url: 'https://x', publisher: 'X', qualified: false }] })],
      now,
    });
    expect(r.known_watch_points).toEqual([]);
  });
  it('sortie IA invalide : ignorée, rapport inchangé', () => {
    const base = buildAnalysis({
      values: full,
      provenance: {},
      photoCount: 0,
      documentCount: 0,
      knowledge: [],
      now,
    });
    expect(mergeAiEnrichment(base, full, 'n’importe quoi' as never)).toEqual(base);
    expect(mergeAiEnrichment(base, full, { summary: 42, extra_checks: 'x' })).toEqual(base);
  });
  it('référence inconnue ou champ vide : point IA rejeté ; résumé IA marqué « déduction IA »', () => {
    const base = buildAnalysis({
      values: full,
      provenance: {},
      photoCount: 0,
      documentCount: 0,
      knowledge: [],
      now,
    });
    const r = mergeAiEnrichment(base, full, {
      summary: 'Résumé neutre fondé sur les informations fournies par l’utilisateur.',
      extra_checks: [
        { label: 'Prix', explanation: 'À comparer', evidence_refs: ['price_eur'] },
        { label: 'Inventé', explanation: 'Rappel constructeur', evidence_refs: ['recall_id'] },
        { label: 'Vide', explanation: 'Finition', evidence_refs: ['trim'] },
      ],
    });
    expect(r.summary_origin).toBe('ai_inference');
    const ai = r.consistency_checks.filter((c) => c.origin === 'ai_inference');
    expect(ai).toHaveLength(1);
    expect(ai[0]).toMatchObject({ status: 'to_verify', evidence_refs: ['price_eur'] });
  });
});

describe('cohérence', () => {
  it('électrique + boîte manuelle : incohérence possible', () => {
    expect(
      consistencyChecks({ fuel: 'electric', gearbox: 'manual' }, now).some(
        (c) => c.id === 'electric_manual' && c.status === 'inconsistent',
      ),
    ).toBe(true);
  });
});

describe('négociation', () => {
  it('arguments fondés sur les constats, sans aucun montant', () => {
    const r = buildAnalysis({
      values: { ...full, first_registration_date: '2015-01-01' },
      provenance: {},
      photoCount: 1,
      documentCount: 0,
      knowledge: [k()],
      now,
    });
    const args = r.negotiation!.points.map((p) => p.argument);
    expect(args).toContain('Historique d’entretien non justifié');
    expect(args).toContain('Année et mise en circulation');
    expect(args.some((a) => a.startsWith('Point de vigilance connu'))).toBe(true);
    expect(JSON.stringify(r.negotiation)).not.toMatch(/\d+\s?€/);
  });
  it('dossier documenté et cohérent : pas d’argument artificiel', () => {
    const r = buildAnalysis({
      values: full,
      provenance: {},
      photoCount: 5,
      documentCount: 3,
      knowledge: [],
      now,
    });
    expect(r.negotiation!.points).toEqual([]);
    expect(r.negotiation!.tips.length).toBeGreaterThan(0);
  });
});

describe('script de négociation IA', () => {
  it('accepté s’il est borné et sans montant ; refusé avec un prix', () => {
    const base = buildAnalysis({
      values: full,
      provenance: {},
      photoCount: 0,
      documentCount: 0,
      knowledge: [],
      now,
    });
    const ok = mergeAiEnrichment(base, full, {
      negotiation_script:
        'Commencez par demander les factures d’entretien, puis appuyez-vous sur l’absence de contrôle technique récent.',
    });
    expect(ok.negotiation?.script).toMatch(/factures/);
    const ko = mergeAiEnrichment(base, full, {
      negotiation_script:
        'Proposez 12 500 € directement, le vendeur acceptera sûrement cette offre.',
    });
    expect(ko.negotiation?.script).toBeUndefined();
  });
});

describe('questions adaptées au véhicule', () => {
  it('beaucoup de km : demander pourquoi, en premier', () => {
    const r = buildAnalysis({
      values: { ...full, year: 2021, mileage_km: 180000, fuel: 'diesel', seller_type: 'private' },
      provenance: {},
      photoCount: 0,
      documentCount: 0,
      knowledge: [],
      now,
    });
    expect(r.questions_for_seller[0]).toMatch(/autant roulé/);
    expect(r.questions_for_seller.join(' ')).toMatch(/distribution/);
    expect(r.questions_for_seller.join(' ')).toMatch(/filtre à particules/);
    expect(r.questions_for_seller.join(' ')).toMatch(/pourquoi le vendez-vous/);
  });
  it('très peu de km : demander pourquoi si peu', () => {
    const r = buildAnalysis({
      values: { ...full, year: 2015, mileage_km: 20000 },
      provenance: {},
      photoCount: 0,
      documentCount: 0,
      knowledge: [],
      now,
    });
    expect(r.questions_for_seller[0]).toMatch(/si peu roulé/);
  });
});
