'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { MailCheck } from 'lucide-react';
import { errorMessage } from '@checkcar/domain';
import {
  fieldErrors,
  forgotPasswordSchema,
  loginSchema,
  resetPasswordSchema,
  signupSchema,
} from '@checkcar/schemas';
import { getBrowserSupabase } from '@/lib/supabase/client';
import { safeNext } from '@/lib/supabase/config';
import { Button } from './ui/button';
import { Checkbox, Input, Select } from './ui/form';
import { Badge } from './ui/display';

type Mode = 'login' | 'signup' | 'forgot' | 'reset';
const schemas = {
  login: loginSchema,
  signup: signupSchema,
  forgot: forgotPasswordSchema,
  reset: resetPasswordSchema,
};
const submitLabel: Record<Mode, string> = {
  login: 'Se connecter',
  signup: 'Créer mon compte',
  forgot: 'Envoyer le lien',
  reset: 'Enregistrer le mot de passe',
};

export function AuthForm({ mode }: { mode: Mode }) {
  const router = useRouter();
  const params = useSearchParams();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [sent, setSent] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFormError(null);
    const fd = new FormData(e.currentTarget);
    const data = Object.fromEntries(fd) as Record<string, unknown>;
    if (mode === 'signup') data.acceptTerms = fd.get('acceptTerms') === 'on';
    const parsed = schemas[mode].safeParse(data);
    if (!parsed.success) return setErrors(fieldErrors(parsed.error));
    setErrors({});

    const sb = getBrowserSupabase();
    if (!sb) return setFormError(errorMessage({ code: 'not_configured' }));
    const v = parsed.data as Record<string, string>;
    const origin = window.location.origin;
    const next = safeNext(params.get('next'));
    setLoading(true);
    try {
      if (mode === 'login') {
        const { error } = await sb.auth.signInWithPassword({
          email: v.email!,
          password: v.password!,
        });
        if (error) throw error;
        router.replace(next);
        router.refresh();
      } else if (mode === 'signup') {
        const { data: res, error } = await sb.auth.signUp({
          email: v.email!,
          password: v.password!,
          options: {
            data: { display_name: v.displayName, account_type: v.accountType },
            emailRedirectTo: `${origin}/auth/callback?next=${encodeURIComponent(next)}`,
          },
        });
        if (error) throw error;
        if (res.session) {
          router.replace(next);
          router.refresh();
        } else
          setSent(
            `Un e-mail de confirmation a été envoyé à ${v.email}. Cliquez sur le lien pour activer votre compte.`,
          );
      } else if (mode === 'forgot') {
        const { error } = await sb.auth.resetPasswordForEmail(v.email!, {
          redirectTo: `${origin}/auth/callback?next=/reset-password`,
        });
        if (error && error.code !== 'user_not_found') throw error;
        // Message neutre : ne révèle pas si un compte existe
        setSent(
          `Si un compte existe pour ${v.email}, vous allez recevoir un lien de réinitialisation.`,
        );
      } else {
        const { error } = await sb.auth.updateUser({ password: v.password! });
        if (error) throw error;
        router.replace('/settings?password=updated');
      }
    } catch (err) {
      setFormError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  if (sent)
    return (
      <div role="status" className="flex flex-col items-center gap-3 py-4 text-center">
        <MailCheck className="size-10 text-primary" aria-hidden />
        <p>{sent}</p>
        <Link href="/login" className="text-sm text-primary-light hover:underline">
          Retour à la connexion
        </Link>
      </div>
    );

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      {formError && (
        <div
          role="alert"
          className="rounded-md border border-danger/40 bg-danger/10 p-3 text-sm text-danger"
        >
          {formError}
        </div>
      )}
      {mode === 'signup' && (
        <Input
          name="displayName"
          label="Nom affiché"
          autoComplete="nickname"
          error={errors.displayName}
        />
      )}
      {mode !== 'reset' && (
        <Input name="email" type="email" label="E-mail" autoComplete="email" error={errors.email} />
      )}
      {mode !== 'forgot' && (
        <Input
          name="password"
          type="password"
          label={mode === 'reset' ? 'Nouveau mot de passe' : 'Mot de passe'}
          autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
          hint={mode === 'login' ? undefined : '10 caractères minimum, avec lettres et chiffres'}
          error={errors.password}
        />
      )}
      {(mode === 'signup' || mode === 'reset') && (
        <Input
          name="confirmPassword"
          type="password"
          label="Confirmer le mot de passe"
          autoComplete="new-password"
          error={errors.confirmPassword}
        />
      )}
      {mode === 'signup' && (
        <>
          <Select
            name="accountType"
            label="Type de compte"
            defaultValue={params.get('type') === 'pro' ? 'professional' : 'individual'}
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
          <p className="-mt-2 text-xs text-muted">
            Lire les{' '}
            <Link href="/legal/cgu" target="_blank" className="text-primary-light hover:underline">
              conditions d’utilisation
            </Link>{' '}
            et la{' '}
            <Link
              href="/legal/confidentialite"
              target="_blank"
              className="text-primary-light hover:underline"
            >
              politique de confidentialité
            </Link>
            .
          </p>
        </>
      )}
      {mode === 'login' && (
        <div className="text-right text-sm">
          <Link href="/forgot-password" className="text-primary-light hover:underline">
            Mot de passe oublié ?
          </Link>
        </div>
      )}
      <Button type="submit" className="w-full" size="lg" loading={loading}>
        {submitLabel[mode]}
      </Button>
    </form>
  );
}

/** Bandeau contextuel de la page de connexion (?reason=…, ?error=…, ?next=…). */
export function LoginNotice() {
  const p = useSearchParams();
  if (p.get('reason') === 'not_configured')
    return (
      <div className="mb-4">
        <Badge tone="warning">Mode non configuré</Badge>
        <p className="mt-2 text-sm text-muted">
          Supabase n’est pas encore configuré : renseignez <code>NEXT_PUBLIC_SUPABASE_URL</code> et{' '}
          <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code> (voir docs/setup-supabase.md).
        </p>
      </div>
    );
  if (p.get('error') === 'link_invalid')
    return (
      <p
        role="alert"
        className="mb-4 rounded-md border border-danger/40 bg-danger/10 p-3 text-sm text-danger"
      >
        Ce lien est invalide ou a expiré. Demandez-en un nouveau.
      </p>
    );
  if (p.get('next'))
    return <p className="mb-4 text-sm text-muted">Connectez-vous pour accéder à cette page.</p>;
  return null;
}
