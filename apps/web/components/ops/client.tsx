'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Flag } from 'lucide-react';
import {
  adminCall,
  createReport,
  createTicket,
  handleReport,
  markNotificationsRead,
  replyTicket,
  setTicketStatus,
} from '@checkcar/api-client';
import { errorMessage, REPORT_REASON_LABEL, TICKET_CATEGORY_LABEL } from '@checkcar/domain';
import { getBrowserSupabase } from '@/lib/supabase/client';
import { Button } from '../ui/button';
import { Input, Select } from '../ui/form';
import { Modal } from '../ui/modal';
import { useToast } from '../ui/toast';

/** Exécute une action, affiche l'erreur lisible, rafraîchit la page. */
function useAction() {
  const router = useRouter();
  const toast = useToast();
  const [busy, setBusy] = useState<string | null>(null);
  const run = async (
    key: string,
    fn: (sb: NonNullable<ReturnType<typeof getBrowserSupabase>>) => Promise<unknown>,
    ok?: string,
  ) => {
    const sb = getBrowserSupabase();
    if (!sb) return false;
    setBusy(key);
    try {
      await fn(sb);
      if (ok) toast(ok, 'success');
      router.refresh();
      return true;
    } catch (e) {
      toast(errorMessage(e), 'danger');
      return false;
    } finally {
      setBusy(null);
    }
  };
  return { busy, run };
}

export function MarkAllRead() {
  const { busy, run } = useAction();
  return (
    <Button
      variant="secondary"
      loading={busy === 'r'}
      onClick={() => run('r', (sb) => markNotificationsRead(sb))}
    >
      Tout marquer comme lu
    </Button>
  );
}

export function NewTicketForm({
  caseId,
  feedback,
}: {
  caseId?: string | null;
  feedback?: boolean;
}) {
  const router = useRouter();
  const { busy, run } = useAction();
  const [v, setV] = useState(
    feedback
      ? { category: 'other', subject: 'Mon avis sur Veyro', body: '' }
      : { category: 'analysis', subject: '', body: '' },
  );
  return (
    <form
      className="space-y-4"
      onSubmit={async (e) => {
        e.preventDefault();
        let id = '';
        if (
          await run(
            'n',
            async (sb) => (id = await createTicket(sb, { ...v, caseId })),
            'Demande envoyée',
          )
        )
          router.push(`/support/${id}`);
      }}
    >
      <div className="grid gap-4 sm:grid-cols-[14rem_1fr]">
        <Select
          label="Sujet"
          value={v.category}
          onChange={(e) => setV({ ...v, category: e.target.value })}
          options={Object.entries(TICKET_CATEGORY_LABEL).map(([value, label]) => ({
            value,
            label,
          }))}
        />
        <Input
          label="Titre"
          value={v.subject}
          onChange={(e) => setV({ ...v, subject: e.target.value })}
          required
          minLength={3}
          maxLength={140}
        />
      </div>
      <label className="block space-y-1 text-sm">
        <span className="font-medium">Votre message</span>
        <textarea
          value={v.body}
          onChange={(e) => setV({ ...v, body: e.target.value })}
          required
          maxLength={5000}
          rows={5}
          className="w-full rounded-md border border-border bg-bg-elevated px-3 py-2"
        />
      </label>
      <Button type="submit" loading={busy === 'n'}>
        Envoyer
      </Button>
    </form>
  );
}

export function TicketReply({
  id,
  staff,
  closed,
}: {
  id: string;
  staff?: boolean;
  closed?: boolean;
}) {
  const { busy, run } = useAction();
  const [body, setBody] = useState('');
  const send = async (internal: boolean) => {
    if (
      body.trim() &&
      (await run(
        internal ? 'i' : 's',
        (sb) => replyTicket(sb, id, body, internal),
        internal ? 'Note ajoutée' : 'Message envoyé',
      ))
    )
      setBody('');
  };
  if (closed && !staff) return <p className="text-sm text-muted">Ce ticket est fermé.</p>;
  return (
    <div className="space-y-3">
      <textarea
        value={body}
        onChange={(e) => setBody(e.target.value)}
        maxLength={5000}
        rows={4}
        placeholder="Votre réponse…"
        aria-label="Réponse"
        className="w-full rounded-md border border-border bg-bg-elevated px-3 py-2 text-sm"
      />
      <div className="flex flex-wrap gap-2">
        <Button loading={busy === 's'} onClick={() => send(false)}>
          {staff ? 'Répondre à l’utilisateur' : 'Envoyer'}
        </Button>
        {staff && (
          <Button variant="dark" loading={busy === 'i'} onClick={() => send(true)}>
            Note interne
          </Button>
        )}
        {!staff && (
          <Button
            variant="secondary"
            onClick={() => run('c', (sb) => setTicketStatus(sb, id, 'closed'), 'Ticket fermé')}
          >
            Fermer le ticket
          </Button>
        )}
      </div>
    </div>
  );
}

export function TicketStatusControl({
  id,
  status,
  priority,
}: {
  id: string;
  status: string;
  priority: string;
}) {
  const { run } = useAction();
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <Select
        label="Statut"
        value={status}
        onChange={(e) =>
          run('st', (sb) => setTicketStatus(sb, id, e.target.value), 'Statut mis à jour')
        }
        options={['open', 'waiting_user', 'resolved', 'closed'].map((v) => ({
          value: v,
          label: {
            open: 'Ouvert',
            waiting_user: 'En attente utilisateur',
            resolved: 'Résolu',
            closed: 'Fermé',
          }[v]!,
        }))}
      />
      <Select
        label="Priorité"
        value={priority}
        onChange={(e) =>
          run('pr', (sb) => setTicketStatus(sb, id, status, e.target.value), 'Priorité mise à jour')
        }
        options={['low', 'normal', 'high'].map((v) => ({
          value: v,
          label: { low: 'Basse', normal: 'Normale', high: 'Haute' }[v]!,
        }))}
      />
    </div>
  );
}

export function ReportButton({
  targetType,
  targetId,
}: {
  targetType: 'knowledge_item' | 'organization' | 'share_link' | 'other';
  targetId?: string;
}) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('inaccurate');
  const [message, setMessage] = useState('');
  const { busy, run } = useAction();
  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1.5 text-xs text-muted hover:text-text"
      >
        <Flag className="size-3.5" aria-hidden /> Signaler
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title="Signaler un problème">
        <div className="space-y-4">
          <Select
            label="Motif"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            options={Object.entries(REPORT_REASON_LABEL).map(([value, label]) => ({
              value,
              label,
            }))}
          />
          <textarea
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            maxLength={2000}
            rows={4}
            placeholder="Précisez (facultatif)"
            aria-label="Précisions"
            className="w-full rounded-md border border-border bg-bg-elevated px-3 py-2 text-sm"
          />
          <Button
            loading={busy === 'r'}
            onClick={async () =>
              (await run(
                'r',
                (sb) =>
                  createReport(sb, {
                    target_type: targetType,
                    target_id: targetId,
                    reason,
                    message,
                  }),
                'Merci, signalement envoyé',
              )) && setOpen(false)
            }
          >
            Envoyer le signalement
          </Button>
          <p className="text-xs text-muted">
            Connexion requise. L’équipe Veyro examine chaque signalement.
          </p>
        </div>
      </Modal>
    </>
  );
}

export function ReportActions({ id }: { id: string }) {
  const { busy, run } = useAction();
  const [note, setNote] = useState('');
  return (
    <div className="space-y-2">
      <input
        value={note}
        onChange={(e) => setNote(e.target.value)}
        maxLength={1000}
        placeholder="Note de traitement"
        aria-label="Note de traitement"
        className="h-9 w-full rounded-md border border-border bg-bg-elevated px-3 text-sm"
      />
      <div className="flex gap-2">
        <Button
          size="sm"
          loading={busy === 'resolved'}
          onClick={() => run('resolved', (sb) => handleReport(sb, id, 'resolved', note), 'Traité')}
        >
          Traité
        </Button>
        <Button
          size="sm"
          variant="secondary"
          loading={busy === 'rejected'}
          onClick={() => run('rejected', (sb) => handleReport(sb, id, 'rejected', note), 'Rejeté')}
        >
          Rejeter
        </Button>
      </div>
    </div>
  );
}

/** Action d'administration sensible : motif obligatoire, confirmation, journalisée côté base. */
export function AdminAction({
  label,
  fn,
  args,
  danger,
  needsReason = true,
}: {
  label: string;
  fn: string;
  args: Record<string, unknown>;
  danger?: boolean;
  needsReason?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const { busy, run } = useAction();
  return (
    <>
      <Button
        size="sm"
        variant={danger ? 'danger' : 'secondary'}
        onClick={() =>
          needsReason ? setOpen(true) : run('a', (sb) => adminCall(sb, fn, args), 'Fait')
        }
      >
        {label}
      </Button>
      <Modal open={open} onClose={() => setOpen(false)} title={label}>
        <div className="space-y-4">
          <Input
            label="Motif (obligatoire, journalisé)"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            minLength={5}
            maxLength={500}
          />
          <Button
            variant={danger ? 'danger' : 'primary'}
            loading={busy === 'a'}
            disabled={reason.trim().length < 5}
            onClick={async () =>
              (await run('a', (sb) => adminCall(sb, fn, { ...args, p_reason: reason }), 'Fait')) &&
              setOpen(false)
            }
          >
            Confirmer
          </Button>
        </div>
      </Modal>
    </>
  );
}

export function PlanEditor({
  plan,
}: {
  plan: {
    id: string;
    name: string;
    price_cents_month: number | null;
    is_public: boolean;
    limits: Record<string, number | null>;
  };
}) {
  const { busy, run } = useAction();
  const [price, setPrice] = useState(
    plan.price_cents_month == null ? '' : String(plan.price_cents_month / 100),
  );
  const [limits, setLimits] = useState(JSON.stringify(plan.limits, null, 1));
  const [priceId, setPriceId] = useState('');
  return (
    <div className="space-y-3 rounded-2xl border border-white/5 bg-surface/70 p-5">
      <p className="text-lg font-semibold">
        {plan.name} <span className="text-sm font-normal text-muted">({plan.id})</span>
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        <Input
          label="Prix mensuel (€)"
          value={price}
          onChange={(e) => setPrice(e.target.value)}
          inputMode="decimal"
        />
        <Input
          label="Identifiant de prix Stripe (laisser vide = inchangé)"
          value={priceId}
          onChange={(e) => setPriceId(e.target.value)}
          placeholder="price_…"
        />
      </div>
      <label className="block space-y-1 text-sm">
        <span className="font-medium">Limites (null = illimité)</span>
        <textarea
          value={limits}
          onChange={(e) => setLimits(e.target.value)}
          rows={7}
          className="w-full rounded-md border border-border bg-bg-elevated px-3 py-2 font-mono text-xs"
        />
      </label>
      <Button
        loading={busy === 'p'}
        onClick={() =>
          run(
            'p',
            async (sb) => {
              const p: Record<string, unknown> = { limits: JSON.parse(limits) };
              if (price.trim() !== '')
                p.price_cents_month = Math.round(Number(price.replace(',', '.')) * 100);
              if (priceId.trim()) p.stripe_price_id = priceId.trim();
              await adminCall(sb, 'admin_update_plan', { p_plan: plan.id, p });
            },
            'Offre mise à jour',
          )
        }
      >
        Enregistrer
      </Button>
    </div>
  );
}

export function AdapterToggle({ k, active }: { k: string; active: boolean }) {
  const { busy, run } = useAction();
  return (
    <Button
      size="sm"
      variant={active ? 'secondary' : 'primary'}
      loading={busy === 'x'}
      onClick={() =>
        run(
          'x',
          (sb) => adminCall(sb, 'admin_set_adapter_status', { p_key: k, p_active: !active }),
          'Adaptateur mis à jour',
        )
      }
    >
      {active ? 'Désactiver' : 'Activer'}
    </Button>
  );
}

export function EmailPreferences({
  userId,
  prefs,
}: {
  userId: string;
  prefs: Record<string, unknown>;
}) {
  const { run } = useAction();
  const [v, setV] = useState({
    email_product: prefs.email_product !== false,
    marketing: prefs.marketing === true,
  });
  const toggle = (k: keyof typeof v) => {
    const next = { ...v, [k]: !v[k] };
    setV(next);
    void run(
      k,
      async (sb) => {
        const { error } = await sb
          .from('profiles')
          .update({ preferences: { ...prefs, ...next } })
          .eq('id', userId);
        if (error) throw error;
      },
      'Préférences enregistrées',
    );
  };
  const row = (k: keyof typeof v, title: string, hint: string) => (
    <label className="flex cursor-pointer items-center justify-between gap-4 py-3">
      <span>
        <span className="block font-medium">{title}</span>
        <span className="text-sm text-muted">{hint}</span>
      </span>
      <input
        type="checkbox"
        checked={v[k]}
        onChange={() => toggle(k)}
        className="size-5 accent-[var(--cc-action)]"
      />
    </label>
  );
  return (
    <div className="divide-y divide-white/5">
      {row(
        'email_product',
        'E-mails produit',
        'Bienvenue, rapport prêt. Les e-mails de sécurité, d’abonnement et du support restent toujours envoyés.',
      )}
      {row('marketing', 'Nouveautés Veyro', 'Rarement, jamais revendu.')}
    </div>
  );
}

export function DataRequestActions({ id, type }: { id: string; type: string }) {
  const router = useRouter();
  const toast = useToast();
  const [open, setOpen] = useState<'delete' | 'reject' | null>(null);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const send = async (action: 'delete' | 'reject') => {
    setBusy(true);
    const res = await fetch(`/api/v1/admin/data-requests/${id}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, note: text }),
    });
    const j = (await res.json().catch(() => ({}))) as { error?: string };
    setBusy(false);
    if (!res.ok)
      return toast(
        j.error === 'last_owner'
          ? 'Seul propriétaire d’une organisation avec des membres : la propriété doit être transférée d’abord.'
          : errorMessage(j.error ?? 'error'),
        'danger',
      );
    toast(action === 'delete' ? 'Compte supprimé définitivement' : 'Demande refusée', 'success');
    setOpen(null);
    router.refresh();
  };
  return (
    <div className="flex gap-2">
      {type === 'deletion' && (
        <Button size="sm" variant="danger" onClick={() => setOpen('delete')}>
          Supprimer le compte
        </Button>
      )}
      <Button size="sm" variant="secondary" onClick={() => setOpen('reject')}>
        Refuser
      </Button>
      <Modal
        open={open !== null}
        onClose={() => setOpen(null)}
        title={open === 'delete' ? 'Suppression définitive' : 'Refuser la demande'}
      >
        <div className="space-y-4">
          {open === 'delete' ? (
            <>
              <p className="text-sm text-muted">
                Compte, dossiers personnels, photos, documents et organisations dont il est l’unique
                membre seront effacés. Irréversible.
              </p>
              <Input
                label="Tapez SUPPRIMER pour confirmer"
                value={text}
                onChange={(e) => setText(e.target.value)}
              />
              <Button
                variant="danger"
                loading={busy}
                disabled={text !== 'SUPPRIMER'}
                onClick={() => send('delete')}
              >
                Supprimer définitivement
              </Button>
            </>
          ) : (
            <>
              <Input
                label="Motif (communiqué à l’utilisateur, journalisé)"
                value={text}
                onChange={(e) => setText(e.target.value)}
              />
              <Button
                loading={busy}
                disabled={text.trim().length < 5}
                onClick={() => send('reject')}
              >
                Refuser
              </Button>
            </>
          )}
        </div>
      </Modal>
    </div>
  );
}
