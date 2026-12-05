'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Download, Trash2 } from 'lucide-react';
import { errorMessage } from '@checkcar/domain';
import { fieldErrors, organizationSchema, profileSchema } from '@checkcar/schemas';
import { getBrowserSupabase } from '@/lib/supabase/client';
import { ACTIVE_ORG_COOKIE } from '@/lib/supabase/config';
import { Button } from '../ui/button';
import { Badge, Card } from '../ui/display';
import { Input, Select } from '../ui/form';
import { Modal } from '../ui/modal';
import { useToast } from '../ui/toast';

/** Exécute une action Supabase avec état de chargement et message d'erreur FR. */
export function useAction() {
  const toast = useToast();
  const [loading, setLoading] = useState(false);
  async function run<T>(
    fn: (
      sb: NonNullable<ReturnType<typeof getBrowserSupabase>>,
    ) => Promise<{ data?: T | null; error: unknown }>,
    success?: string,
  ) {
    const sb = getBrowserSupabase();
    if (!sb) return (toast(errorMessage({ code: 'not_configured' }), 'danger'), undefined);
    setLoading(true);
    try {
      const { data, error } = await fn(sb);
      if (error) throw error;
      if (success) toast(success, 'success');
      return { data: data ?? undefined };
    } catch (e) {
      toast(errorMessage(e), 'danger');
      return undefined;
    } finally {
      setLoading(false);
    }
  }
  return { run, loading };
}

export const setActiveOrg = (id: string) =>
  (document.cookie = `${ACTIVE_ORG_COOKIE}=${id}; path=/; max-age=31536000; samesite=lax`);

export function ProfileForm({
  userId,
  profile,
}: {
  userId: string;
  profile: { display_name: string; locale: string; account_type: string };
}) {
  const router = useRouter();
  const { run, loading } = useAction();
  const [errors, setErrors] = useState<Record<string, string>>({});

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const parsed = profileSchema.safeParse(Object.fromEntries(new FormData(e.currentTarget)));
    if (!parsed.success) return setErrors(fieldErrors(parsed.error));
    setErrors({});
    const v = parsed.data;
    const ok = await run(
      async (sb) =>
        await sb
          .from('profiles')
          .update({ display_name: v.displayName, locale: v.locale, account_type: v.accountType })
          .eq('id', userId),
      'Profil enregistré',
    );
    if (ok) router.refresh();
  }

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-4 sm:grid-cols-2">
      <Input
        name="displayName"
        label="Nom affiché"
        defaultValue={profile.display_name}
        error={errors.displayName}
      />
      <Select
        name="locale"
        label="Langue"
        defaultValue={profile.locale}
        options={[
          { value: 'fr', label: 'Français' },
          { value: 'en', label: 'English (bientôt)' },
        ]}
      />
      <Select
        name="accountType"
        label="Type de compte"
        defaultValue={profile.account_type}
        options={[
          { value: 'individual', label: 'Particulier' },
          { value: 'professional', label: 'Professionnel' },
        ]}
      />
      <div className="flex items-end">
        <Button type="submit" loading={loading}>
          Enregistrer
        </Button>
      </div>
    </form>
  );
}

const REQUEST_STATUS: Record<string, string> = {
  pending: 'En attente',
  processing: 'En cours de traitement',
};

/** Droits RGPD : la demande est enregistrée ; le traitement final est réalisé côté serveur (phase 11). */
export function DataRights({
  open,
}: {
  open: { type: 'export' | 'deletion'; status: string; created_at: string }[];
}) {
  const router = useRouter();
  const { run, loading } = useAction();
  const [confirm, setConfirm] = useState(false);
  const [typed, setTyped] = useState('');
  const pending = (t: string) => open.find((r) => r.type === t);

  async function request(type: 'export' | 'deletion') {
    const ok = await run(
      async (sb) => await sb.rpc('request_data', { p_type: type }),
      type === 'export' ? 'Demande d’export enregistrée' : 'Demande de suppression enregistrée',
    );
    if (ok) {
      setConfirm(false);
      router.refresh();
    }
  }

  return (
    <div className="grid gap-4 md:grid-cols-2">
      <Card>
        <Download className="mb-2 size-5 text-primary" aria-hidden />
        <p className="font-medium">Exporter mes données</p>
        <p className="mt-1 text-sm text-muted">
          Recevez une copie de vos données personnelles et de vos dossiers.
        </p>
        <div className="mt-4">
          {pending('export') ? (
            <Badge tone="info">{REQUEST_STATUS[pending('export')!.status]}</Badge>
          ) : (
            <Button variant="secondary" loading={loading} onClick={() => request('export')}>
              Demander l’export
            </Button>
          )}
        </div>
      </Card>
      <Card className="border-danger/30">
        <Trash2 className="mb-2 size-5 text-danger" aria-hidden />
        <p className="font-medium">Supprimer mon compte</p>
        <p className="mt-1 text-sm text-muted">
          Votre compte, vos dossiers et vos documents seront supprimés définitivement.
        </p>
        <div className="mt-4">
          {pending('deletion') ? (
            <Badge tone="warning">{REQUEST_STATUS[pending('deletion')!.status]}</Badge>
          ) : (
            <Button variant="danger" onClick={() => setConfirm(true)}>
              Demander la suppression
            </Button>
          )}
        </div>
      </Card>
      <Modal open={confirm} onClose={() => setConfirm(false)} title="Supprimer votre compte ?">
        <p className="text-sm text-muted">
          Cette action est irréversible une fois traitée. Si vous êtes le seul propriétaire d’une
          organisation, transférez d’abord la propriété.
        </p>
        <div className="mt-4">
          <Input
            label="Tapez SUPPRIMER pour confirmer"
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            autoComplete="off"
          />
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setConfirm(false)}>
            Annuler
          </Button>
          <Button
            variant="danger"
            disabled={typed !== 'SUPPRIMER'}
            loading={loading}
            onClick={() => request('deletion')}
          >
            Confirmer la demande
          </Button>
        </div>
      </Modal>
    </div>
  );
}

export function CreateOrgForm() {
  const router = useRouter();
  const { run, loading } = useAction();
  const [error, setError] = useState<string>();

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const parsed = organizationSchema.safeParse(Object.fromEntries(new FormData(e.currentTarget)));
    if (!parsed.success) return setError(fieldErrors(parsed.error).name);
    setError(undefined);
    const res = await run<string>(
      async (sb) => await sb.rpc('create_organization', { p_name: parsed.data.name }),
      'Organisation créée',
    );
    if (res?.data) {
      setActiveOrg(res.data);
      router.refresh();
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-3 sm:flex-row sm:items-start">
      <div className="flex-1">
        <Input
          name="name"
          label="Nom de l’organisation"
          placeholder="Ex. Garage du Centre"
          error={error}
        />
      </div>
      <Button type="submit" loading={loading} className="sm:mt-7">
        Créer l’organisation
      </Button>
    </form>
  );
}
