'use client';

import Link from 'next/link';
import { useState } from 'react';
import { fieldErrors, loginSchema, signupSchema } from '@checkcar/schemas';
import { Button } from './ui/button';
import { Checkbox, Input, Select } from './ui/form';
import { useToast } from './ui/toast';

/** Formulaires auth validés côté client. Le branchement Supabase Auth arrive en phase 3. */
export function AuthForm({ mode }: { mode: 'login' | 'signup' }) {
  const toast = useToast();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const data = Object.fromEntries(fd) as Record<string, unknown>;
    if (mode === 'signup') data.acceptTerms = fd.get('acceptTerms') === 'on';
    const r = (mode === 'login' ? loginSchema : signupSchema).safeParse(data);
    if (!r.success) return setErrors(fieldErrors(r.error));
    setErrors({});
    setLoading(true);
    setTimeout(() => {
      setLoading(false);
      toast(
        'L’authentification sera branchée en phase 3 — formulaire validé, aucun compte créé.',
        'info',
      );
    }, 400);
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      {mode === 'signup' && (
        <Input
          name="displayName"
          label="Nom affiché"
          autoComplete="nickname"
          error={errors.displayName}
        />
      )}
      <Input name="email" type="email" label="E-mail" autoComplete="email" error={errors.email} />
      <Input
        name="password"
        type="password"
        label="Mot de passe"
        autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
        hint={mode === 'signup' ? '10 caractères minimum, avec lettres et chiffres' : undefined}
        error={errors.password}
      />
      {mode === 'signup' && (
        <>
          <Input
            name="confirmPassword"
            type="password"
            label="Confirmer le mot de passe"
            autoComplete="new-password"
            error={errors.confirmPassword}
          />
          <Select
            name="accountType"
            label="Type de compte"
            defaultValue="individual"
            options={[
              { value: 'individual', label: 'Particulier' },
              { value: 'professional', label: 'Professionnel' },
            ]}
          />
          <Checkbox
            name="acceptTerms"
            label="J’accepte les conditions d’utilisation et la politique de confidentialité"
            error={errors.acceptTerms}
          />
        </>
      )}
      {mode === 'login' && (
        <div className="text-right text-sm">
          <Link href="/login" className="text-primary-light hover:underline">
            Mot de passe oublié ?
          </Link>
        </div>
      )}
      <Button type="submit" className="w-full" size="lg" loading={loading}>
        {mode === 'login' ? 'Se connecter' : 'Créer mon compte'}
      </Button>
    </form>
  );
}
