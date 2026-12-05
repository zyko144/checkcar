'use client';

import { useRouter } from 'next/navigation';
import { Dropdown } from '../ui/dropdown';
import { useState } from 'react';
import { Copy, UserPlus } from 'lucide-react';
import { canOrg, ORG_ROLE_LABEL, ORG_ROLES, type OrgRole } from '@checkcar/domain';
import { fieldErrors, invitationSchema } from '@checkcar/schemas';
import { Button } from '../ui/button';
import { Badge, Card, Table } from '../ui/display';
import { Input, Select } from '../ui/form';
import { useToast } from '../ui/toast';
import { setActiveOrg, useAction } from './forms';

export type Member = { user_id: string; role: OrgRole; display_name: string; created_at: string };
export type Invitation = { id: string; email: string; role: OrgRole; expires_at: string };

const fmt = (d: string) => new Date(d).toLocaleDateString('fr-FR');
const roleOptions = (withOwner: boolean) =>
  ORG_ROLES.filter((r) => withOwner || r !== 'owner').map((r) => ({
    value: r,
    label: ORG_ROLE_LABEL[r],
  }));

/** L'UI masque les actions non permises (domain.canOrg) ; la base reste l'autorité (fonctions SQL + RLS). */
export function TeamManager({
  orgId,
  me,
  myRole,
  members,
  invitations,
}: {
  orgId: string;
  me: string;
  myRole: OrgRole;
  members: Member[];
  invitations: Invitation[];
}) {
  const router = useRouter();
  const toast = useToast();
  const { run, loading } = useAction();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [link, setLink] = useState<string | null>(null);
  const manage = canOrg(myRole, 'members.manage');
  const isOwner = myRole === 'owner';

  async function invite(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const parsed = invitationSchema.safeParse(Object.fromEntries(new FormData(form)));
    if (!parsed.success) return setErrors(fieldErrors(parsed.error));
    setErrors({});
    const res = await run<string>(
      async (sb) =>
        await sb.rpc('create_invitation', {
          p_org: orgId,
          p_email: parsed.data.email,
          p_role: parsed.data.role,
        }),
      'Invitation créée',
    );
    if (res?.data) {
      setLink(`${window.location.origin}/invite/${res.data}`);
      // e-mail d'invitation (le lien reste aussi affiché, au cas où l'e-mail n'arriverait pas)
      void fetch('/api/v1/emails/invitation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: res.data }),
      }).catch(() => {});
      form.reset();
      router.refresh();
    }
  }

  const changeRole = async (userId: string, role: OrgRole) =>
    (await run(
      async (sb) =>
        await sb.rpc('update_member_role', { p_org: orgId, p_user: userId, p_role: role }),
      'Rôle mis à jour',
    )) && router.refresh();

  async function remove(userId: string) {
    const ok = await run(
      async (sb) => await sb.rpc('remove_member', { p_org: orgId, p_user: userId }),
      userId === me ? 'Vous avez quitté l’organisation' : 'Membre retiré',
    );
    if (!ok) return;
    if (userId === me) {
      setActiveOrg('');
      router.push('/pro');
    }
    router.refresh();
  }

  const revoke = async (id: string) =>
    (await run(
      async (sb) => await sb.rpc('revoke_invitation', { p_id: id }),
      'Invitation révoquée',
    )) && router.refresh();

  return (
    <div className="space-y-10">
      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Membres ({members.length})</h2>
        <Table
          caption="Membres de l’organisation"
          head={['Nom', 'Rôle', 'Depuis', '']}
          rows={members.map((m) => {
            const editable = manage && m.user_id !== me && (isOwner || m.role !== 'owner');
            return [
              <span key="n">
                {m.display_name || 'Sans nom'}{' '}
                {m.user_id === me && <span className="text-xs text-muted">(vous)</span>}
              </span>,
              editable ? (
                <Dropdown
                  key="r"
                  aria-label={`Rôle de ${m.display_name}`}
                  size="sm"
                  className="min-w-36"
                  defaultValue={m.role}
                  disabled={loading}
                  onChange={(e) => changeRole(m.user_id, e.target.value as OrgRole)}
                  options={roleOptions(isOwner)}
                />
              ) : (
                <Badge key="r" tone={m.role === 'owner' ? 'info' : 'neutral'}>
                  {ORG_ROLE_LABEL[m.role]}
                </Badge>
              ),
              fmt(m.created_at),
              m.user_id === me || editable ? (
                <Button
                  key="a"
                  size="sm"
                  variant="tertiary"
                  disabled={loading}
                  onClick={() => remove(m.user_id)}
                >
                  {m.user_id === me ? 'Quitter' : 'Retirer'}
                </Button>
              ) : null,
            ];
          })}
        />
      </section>

      {manage ? (
        <section className="space-y-3">
          <h2 className="text-lg font-semibold">Inviter un collaborateur</h2>
          <Card>
            <form
              onSubmit={invite}
              noValidate
              className="grid gap-4 sm:grid-cols-[1fr_200px_auto] sm:items-start"
            >
              <Input name="email" type="email" label="E-mail" error={errors.email} />
              <Select name="role" label="Rôle" defaultValue="seller" options={roleOptions(false)} />
              <Button type="submit" loading={loading} className="sm:mt-7">
                <UserPlus className="size-4" aria-hidden /> Inviter
              </Button>
            </form>
            {link && (
              <div
                role="status"
                className="mt-4 rounded-md border border-primary/40 bg-primary/10 p-3 text-sm"
              >
                <p className="mb-2">
                  Lien d’invitation (valable 7 jours, à usage unique) — envoyez-le à votre
                  collaborateur :
                </p>
                <div className="flex gap-2">
                  <code className="flex-1 truncate rounded bg-bg px-2 py-1.5 text-xs">{link}</code>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() =>
                      navigator.clipboard.writeText(link).then(() => toast('Lien copié', 'success'))
                    }
                  >
                    <Copy className="size-4" aria-hidden /> Copier
                  </Button>
                </div>
                <p className="mt-2 text-xs text-muted">
                  L’envoi automatique par e-mail arrivera en phase 11. Ce lien n’est affiché qu’une
                  fois.
                </p>
              </div>
            )}
          </Card>

          <h3 className="pt-4 font-semibold">Invitations en attente ({invitations.length})</h3>
          <Table
            caption="Invitations en attente"
            head={['E-mail', 'Rôle', 'Expire le', '']}
            rows={invitations.map((i) => [
              i.email,
              ORG_ROLE_LABEL[i.role],
              fmt(i.expires_at),
              <Button
                key="r"
                size="sm"
                variant="tertiary"
                disabled={loading}
                onClick={() => revoke(i.id)}
              >
                Révoquer
              </Button>,
            ])}
            empty="Aucune invitation en attente"
          />
        </section>
      ) : (
        <p className="text-sm text-muted">
          Seuls les propriétaires et administrateurs peuvent gérer les membres.
        </p>
      )}
    </div>
  );
}

export function AcceptInvite({ token }: { token: string }) {
  const router = useRouter();
  const { run, loading } = useAction();
  async function accept() {
    const res = await run<string>(
      async (sb) => await sb.rpc('accept_invitation', { p_token: token }),
      'Bienvenue dans l’équipe !',
    );
    if (res?.data) {
      setActiveOrg(res.data);
      router.replace('/pro');
      router.refresh();
    }
  }
  return (
    <Button size="lg" className="w-full" loading={loading} onClick={accept}>
      Rejoindre l’organisation
    </Button>
  );
}
