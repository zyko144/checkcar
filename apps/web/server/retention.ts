import type { SupabaseClient } from '@supabase/supabase-js';
import { deleteAccount } from './gdpr';
import { log, reason } from './log';

const DAY = 864e5;
export const INACTIVE_AFTER_DAYS = 3 * 365;
export const GRACE_DAYS = 30;

type AuthUser = { id: string; created_at: string; last_sign_in_at?: string | null };

/** Décision pure (testée) : rien, prévenir, annuler la prévenance (reconnecté) ou supprimer. */
export function retentionAction(
  u: AuthUser,
  warnedAt: string | null,
  exempt: boolean,
  now = Date.now(),
) {
  if (exempt) return warnedAt ? 'clear' : 'none';
  const last = new Date(u.last_sign_in_at ?? u.created_at).getTime();
  if (warnedAt) {
    const warned = new Date(warnedAt).getTime();
    if (last > warned) return 'clear';
    return now - warned >= GRACE_DAYS * DAY ? 'delete' : 'none';
  }
  return now - last >= INACTIVE_AFTER_DAYS * DAY ? 'warn' : 'none';
}

/**
 * Applique la politique de conservation (client service). Exemptés : staff et abonnements actifs.
 * Au plus `maxDeletes` suppressions par passage ; chaque suppression est journalisée.
 */
export async function runRetention(admin: SupabaseClient, maxDeletes = 20) {
  const res = { warned: 0, deleted: 0, cleared: 0, errors: 0 };
  const [{ data: staff }, { data: subs }] = await Promise.all([
    admin.from('platform_roles').select('user_id'),
    admin
      .from('subscriptions')
      .select('user_id')
      .in('status', ['active', 'trialing', 'past_due'])
      .not('user_id', 'is', null),
  ]);
  const exempt = new Set([...(staff ?? []), ...(subs ?? [])].map((r) => r.user_id as string));
  for (let page = 1; ; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
    if (error || !data.users.length) break;
    const ids = data.users.map((u) => u.id);
    const { data: profiles } = await admin
      .from('profiles')
      .select('id, inactivity_warned_at')
      .in('id', ids);
    const warned = new Map(
      (profiles ?? []).map((p) => [p.id as string, p.inactivity_warned_at as string | null]),
    );
    for (const u of data.users) {
      const action = retentionAction(u, warned.get(u.id) ?? null, exempt.has(u.id));
      try {
        if (action === 'warn') {
          const deleteOn = new Date(Date.now() + GRACE_DAYS * DAY).toLocaleDateString('fr-FR');
          await admin
            .from('profiles')
            .update({ inactivity_warned_at: new Date().toISOString() })
            .eq('id', u.id);
          await admin.from('email_outbox').insert({
            user_id: u.id,
            template: 'inactivity_warning',
            payload: { delete_on: deleteOn, link: '/login' },
          });
          res.warned++;
        } else if (action === 'clear') {
          await admin.from('profiles').update({ inactivity_warned_at: null }).eq('id', u.id);
          res.cleared++;
        } else if (action === 'delete' && res.deleted < maxDeletes) {
          await admin.from('audit_logs').insert({
            actor_id: null,
            action: 'account.deleted_inactive',
            target_type: 'user',
            target_id: u.id,
            metadata: {},
          });
          await deleteAccount(admin, u.id);
          res.deleted++;
        }
      } catch (e) {
        res.errors++;
        log('error', 'retention.failed', { action, reason: reason(e) });
      }
    }
    if (data.users.length < 1000) break;
  }
  log('info', 'retention.run', res);
  return res;
}
