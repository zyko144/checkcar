'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ShieldCheck } from 'lucide-react';
import { safeNext } from '@/lib/supabase/config';
import { getBrowserSupabase } from '@/lib/supabase/client';
import { Button } from '../ui/button';
import { Input } from '../ui/form';

type State =
  | { step: 'loading' }
  | { step: 'enroll'; factorId: string; qr: string; secret: string }
  | { step: 'verify'; factorId: string }
  | { step: 'error'; message: string };

/** Double authentification TOTP (application d'authentification). Obligatoire pour les rôles admin et support. */
export function MfaFlow({ next }: { next?: string }) {
  const router = useRouter();
  const [s, setS] = useState<State>({ step: 'loading' });
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => {
    const sb = getBrowserSupabase();
    (async () => {
      if (!sb) return setS({ step: 'error', message: 'Service non configuré.' });
      const { data, error } = await sb.auth.mfa.listFactors();
      if (error)
        return setS({ step: 'error', message: 'Impossible de lire vos facteurs. Réessayez.' });
      const verified = data.totp.find((f) => f.status === 'verified');
      if (verified) return setS({ step: 'verify', factorId: verified.id });
      // facteurs non vérifiés d'une tentative précédente : nettoyés avant un nouvel enrôlement
      for (const f of data.all.filter((f) => f.status !== 'verified'))
        await sb.auth.mfa.unenroll({ factorId: f.id });
      const en = await sb.auth.mfa.enroll({
        factorType: 'totp',
        friendlyName: `CheckCar ${new Date().toISOString().slice(0, 10)}`,
      });
      if (en.error)
        return setS({ step: 'error', message: 'Activation impossible pour le moment.' });
      setS({
        step: 'enroll',
        factorId: en.data.id,
        qr: en.data.totp.qr_code,
        secret: en.data.totp.secret,
      });
    })();
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (s.step !== 'enroll' && s.step !== 'verify') return;
    const sb = getBrowserSupabase();
    if (!sb) return;
    setBusy(true);
    setErr('');
    const { error } = await sb.auth.mfa.challengeAndVerify({
      factorId: s.factorId,
      code: code.replace(/\s/g, ''),
    });
    setBusy(false);
    if (error) return setErr('Code incorrect ou expiré. Utilisez le code affiché maintenant.');
    router.replace(safeNext(next, '/dashboard'));
    router.refresh();
  }

  if (s.step === 'loading') return <p className="text-sm text-muted">Chargement…</p>;
  if (s.step === 'error') return <p className="text-sm text-danger">{s.message}</p>;
  return (
    <form onSubmit={submit} className="max-w-md space-y-5">
      {s.step === 'enroll' ? (
        <>
          <p className="text-sm text-muted">
            Scannez ce QR code avec une application d’authentification (Google Authenticator,
            Microsoft Authenticator, 1Password…), puis saisissez le code à 6 chiffres.
          </p>
          {/* eslint-disable-next-line @next/next/no-img-element -- QR code SVG local (data URI) */}
          <img
            src={s.qr}
            alt="QR code d’activation de la double authentification"
            className="size-48 rounded-lg bg-white p-2"
          />
          <p className="text-xs text-muted">
            Saisie manuelle : <code className="select-all break-all text-text">{s.secret}</code>
          </p>
        </>
      ) : (
        <p className="flex items-center gap-2 text-sm text-muted">
          <ShieldCheck className="size-5 text-primary-light" aria-hidden /> Saisissez le code de
          votre application d’authentification.
        </p>
      )}
      <Input
        label="Code à 6 chiffres"
        value={code}
        onChange={(e) => setCode(e.target.value)}
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={7}
        required
        error={err || undefined}
      />
      <Button type="submit" loading={busy}>
        {s.step === 'enroll' ? 'Activer' : 'Vérifier'}
      </Button>
    </form>
  );
}
