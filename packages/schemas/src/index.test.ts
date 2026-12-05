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
