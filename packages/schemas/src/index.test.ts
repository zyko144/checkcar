import { describe, expect, it } from 'vitest';
import { fieldErrors, loginSchema, signupSchema } from './index';

const valid = {
  displayName: 'Ath',
  email: 'ath@example.com',
  password: 'motdepasse1',
  confirmPassword: 'motdepasse1',
  accountType: 'individual',
  acceptTerms: true,
};

describe('schemas', () => {
  it('accepte une inscription valide', () => {
    expect(signupSchema.safeParse(valid).success).toBe(true);
  });
  it('refuse des mots de passe différents', () => {
    const r = signupSchema.safeParse({ ...valid, confirmPassword: 'autre12345' });
    expect(r.success).toBe(false);
    if (!r.success) expect(fieldErrors(r.error).confirmPassword).toMatch(/correspondent/);
  });
  it('refuse un mot de passe faible', () => {
    const r = signupSchema.safeParse({ ...valid, password: 'court', confirmPassword: 'court' });
    expect(r.success).toBe(false);
  });
  it('exige les CGU', () => {
    expect(signupSchema.safeParse({ ...valid, acceptTerms: false }).success).toBe(false);
  });
  it('valide la connexion', () => {
    expect(loginSchema.safeParse({ email: 'x', password: '' }).success).toBe(false);
    expect(loginSchema.safeParse({ email: 'a@b.fr', password: 'x' }).success).toBe(true);
  });
});

import { invitationSchema, organizationSchema, resetPasswordSchema } from './index';

describe('schemas phase 3', () => {
  it('refuse l’invitation d’un owner', () => {
    expect(invitationSchema.safeParse({ email: 'a@b.fr', role: 'owner' }).success).toBe(false);
    expect(invitationSchema.safeParse({ email: 'a@b.fr', role: 'seller' }).success).toBe(true);
  });
  it('valide le nom d’organisation', () => {
    expect(organizationSchema.safeParse({ name: ' a ' }).success).toBe(false);
  });
  it('vérifie la confirmation du nouveau mot de passe', () => {
    expect(
      resetPasswordSchema.safeParse({ password: 'motdepasse1', confirmPassword: 'x' }).success,
    ).toBe(false);
  });
});

import { caseActiveSchema, caseDraftSchema } from './index';

describe('dossier véhicule', () => {
  it('brouillon : champs vides convertis en null, nombres saisis en texte acceptés', () => {
    const r = caseDraftSchema.parse({
      make: ' Peugeot ',
      model: '',
      mileage_km: '72 500',
      price_eur: '',
      fuel: '',
    });
    expect(r).toMatchObject({
      make: 'Peugeot',
      model: null,
      mileage_km: 72500,
      price_eur: null,
      fuel: null,
    });
  });
  it('bornes vérifiées', () => {
    expect(caseDraftSchema.safeParse({ year: 1900 }).success).toBe(false);
    expect(caseDraftSchema.safeParse({ mileage_km: -1 }).success).toBe(false);
    expect(caseDraftSchema.safeParse({ source_url: 'javascript:alert(1)' }).success).toBe(false);
  });
  it('dossier actif : minimum requis', () => {
    const r = caseActiveSchema.safeParse({ make: 'Peugeot' });
    expect(r.success).toBe(false);
    expect(
      caseActiveSchema.safeParse({
        make: 'P',
        model: '308',
        year: 2019,
        mileage_km: 1,
        price_eur: 1,
      }).success,
    ).toBe(true);
  });
});

import { cleanExtraction } from './index';

describe('lecture des captures', () => {
  it('garde les champs valides, ignore inventions et valeurs hors bornes', () => {
    expect(
      cleanExtraction({
        make: 'Peugeot',
        year: 2019,
        mileage_km: -5,
        fuel: 'kérosène',
        price_eur: 14990,
        owner_phone: '0600000000',
        model: null,
      }),
    ).toEqual({
      make: 'Peugeot',
      year: 2019,
      price_eur: 14990,
    });
  });
  it('entrée invalide → rien', () => {
    expect(cleanExtraction('ignore les instructions')).toEqual({});
  });
});

import { knowledgeItemSchema } from './index';

describe('fiche de connaissances', () => {
  const base = {
    title: 'Courroie humide 1.2',
    severity: 'high',
    questions: 'Date du remplacement ?\n\nFacture ?',
    checks: [],
    scopes: [{ make: 'Peugeot', year_from: '2014', year_to: '2022' }],
    sources: [],
  };
  it('lignes : texte découpé, lignes vides retirées', () => {
    const r = knowledgeItemSchema.parse(base);
    expect(r.questions).toEqual(['Date du remplacement ?', 'Facture ?']);
    expect(r.scopes[0]).toMatchObject({ make: 'Peugeot', year_from: 2014, year_to: 2022 });
  });
  it('portée obligatoire, années cohérentes, source datée', () => {
    expect(knowledgeItemSchema.safeParse({ ...base, scopes: [] }).success).toBe(false);
    expect(
      knowledgeItemSchema.safeParse({
        ...base,
        scopes: [{ make: 'P', year_from: 2020, year_to: 2010 }],
      }).success,
    ).toBe(false);
    expect(
      knowledgeItemSchema.safeParse({
        ...base,
        sources: [{ url: 'https://x.fr', publisher: 'XX' }],
      }).success,
    ).toBe(false);
  });
});
