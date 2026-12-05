import { createHmac, timingSafeEqual } from 'node:crypto';
import { serviceSupabase } from './auth';
import { log, reason } from './log';

/**
 * E-mails transactionnels (file `email_outbox`). Fournisseur remplaçable : `console` par défaut (journalise sans contenu),
 * `resend` si RESEND_API_KEY est défini. Les e-mails non essentiels respectent les préférences et contiennent un lien de désinscription.
 */
export type Template =
  | 'welcome'
  | 'invitation'
  | 'report_ready'
  | 'subscription_changed'
  | 'security'
  | 'verification_decision'
  | 'ticket_reply'
  | 'inactivity_warning';
/** Non essentiels : désactivables par l'utilisateur. */
export const NON_ESSENTIAL: Template[] = ['welcome', 'report_ready'];

const siteUrl = () => process.env.NEXT_PUBLIC_SITE_URL || 'https://checkcar-omega.vercel.app';

export function unsubscribeToken(
  userId: string,
  secret = process.env.UNSUBSCRIBE_SECRET || process.env.SUPABASE_SECRET_KEY || '',
) {
  return createHmac('sha256', `unsub:${secret}`).update(userId).digest('base64url');
}
export function verifyUnsubscribe(userId: string, token: string, secret?: string) {
  const a = Buffer.from(unsubscribeToken(userId, secret));
  const b = Buffer.from(token);
  return a.length === b.length && timingSafeEqual(a, b);
}

const esc = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!,
  );

export function renderEmail(
  t: Template,
  payload: Record<string, unknown>,
  unsubscribeUrl?: string,
) {
  const link =
    typeof payload.link === 'string' && payload.link.startsWith('/')
      ? `${siteUrl()}${payload.link}`
      : typeof payload.url === 'string'
        ? payload.url
        : siteUrl();
  const content: Record<Template, [string, string, string]> = {
    welcome: [
      'Bienvenue sur CheckCar',
      'Votre compte est prêt. Collez le lien d’une annonce pour créer votre premier dossier.',
      'Analyser une voiture',
    ],
    invitation: [
      'Invitation à rejoindre une équipe CheckCar',
      `Vous êtes invité à rejoindre ${esc(String(payload.org ?? 'une organisation'))} sur CheckCar.`,
      'Accepter l’invitation',
    ],
    report_ready: [
      'Votre analyse est prête',
      'Le rapport de votre dossier véhicule est disponible.',
      'Voir le rapport',
    ],
    subscription_changed: [
      'Votre abonnement a changé',
      `Offre : ${esc(String(payload.plan_id ?? ''))} · statut : ${esc(String(payload.status ?? ''))}.`,
      'Voir mon abonnement',
    ],
    security: [
      'Information de sécurité sur votre compte',
      esc(String(payload.title ?? 'Une modification a été apportée à votre compte.')),
      'Ouvrir CheckCar',
    ],
    verification_decision: [
      payload.decision === 'verified'
        ? 'Votre entreprise est vérifiée'
        : 'Vérification de votre entreprise',
      payload.decision === 'verified'
        ? 'Votre fiche publique est en ligne.'
        : 'Votre demande n’a pas été acceptée. Consultez le motif et renvoyez-la.',
      'Voir le détail',
    ],
    inactivity_warning: [
      'Votre compte CheckCar sera supprimé',
      `Vous ne vous êtes pas connecté depuis plus de 3 ans. Sans connexion avant le ${esc(String(payload.delete_on ?? ''))}, votre compte, vos dossiers et vos documents seront supprimés définitivement. Une simple connexion suffit pour le conserver.`,
      'Me connecter',
    ],
    ticket_reply: [
      'Réponse du support CheckCar',
      `Nouvelle réponse sur : ${esc(String(payload.title ?? 'votre demande'))}.`,
      'Lire la réponse',
    ],
  };
  const [subject, text, cta] = content[t];
  const html = `<!doctype html><html lang="fr"><body style="margin:0;background:#000;font-family:system-ui,sans-serif;color:#F4F7FB">
<div style="max-width:520px;margin:0 auto;padding:32px 24px">
<p style="font-weight:700;font-size:18px;margin:0 0 24px">CheckCar</p>
<h1 style="font-size:22px;margin:0 0 12px">${esc(subject)}</h1>
<p style="color:#9AA8BA;line-height:1.6;margin:0 0 24px">${text}</p>
<a href="${esc(link)}" style="display:inline-block;background:#1F6FEB;color:#fff;text-decoration:none;padding:12px 20px;border-radius:10px;font-weight:600">${esc(cta)}</a>
${unsubscribeUrl ? `<p style="color:#9AA8BA;font-size:12px;margin-top:32px">Vous recevez cet e-mail car vous avez un compte CheckCar. <a href="${esc(unsubscribeUrl)}" style="color:#67A6FF">Ne plus recevoir ces e-mails</a>.</p>` : ''}
</div></body></html>`;
  return { subject, html, text: `${subject}\n\n${text.replace(/<[^>]+>/g, '')}\n\n${link}` };
}

async function send(to: string, mail: { subject: string; html: string; text: string }) {
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    log('info', 'email.console', { subject: mail.subject }); // aucun envoi réel sans fournisseur configuré
    return 'skipped' as const;
  }
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: process.env.EMAIL_FROM || 'CheckCar <onboarding@resend.dev>',
      to,
      subject: mail.subject,
      html: mail.html,
      text: mail.text,
    }),
  });
  if (!res.ok) throw new Error(`resend_${res.status}`);
  return 'sent' as const;
}

/** Envoie au plus `limit` e-mails en attente. Appelé par la tâche planifiée et après certaines actions. */
export async function flushEmails(limit = 20) {
  const admin = serviceSupabase();
  if (!admin) return { processed: 0 };
  const { data: rows } = await admin
    .from('email_outbox')
    .select('id, user_id, to_email, template, payload, attempts')
    .eq('status', 'queued')
    .order('created_at')
    .limit(limit);
  let processed = 0;
  for (const r of rows ?? []) {
    processed++;
    try {
      let to = r.to_email as string | null;
      let prefs: Record<string, unknown> = {};
      if (r.user_id) {
        const [{ data: u }, { data: p }] = await Promise.all([
          admin.auth.admin.getUserById(r.user_id),
          admin.from('profiles').select('preferences').eq('id', r.user_id).maybeSingle(),
        ]);
        to ||= u.user?.email ?? null;
        prefs = (p?.preferences as Record<string, unknown>) ?? {};
      }
      const t = r.template as Template;
      if (!to || (NON_ESSENTIAL.includes(t) && prefs.email_product === false)) {
        await admin
          .from('email_outbox')
          .update({ status: 'skipped', sent_at: new Date().toISOString() })
          .eq('id', r.id);
        continue;
      }
      const unsub =
        NON_ESSENTIAL.includes(t) && r.user_id
          ? `${siteUrl()}/api/v1/unsubscribe?u=${r.user_id}&t=${unsubscribeToken(r.user_id)}`
          : undefined;
      const status = await send(to, renderEmail(t, r.payload as Record<string, unknown>, unsub));
      await admin
        .from('email_outbox')
        .update({ status, sent_at: new Date().toISOString(), attempts: r.attempts + 1 })
        .eq('id', r.id);
    } catch (e) {
      const attempts = (r.attempts as number) + 1;
      log('warn', 'email.failed', { id: r.id, template: r.template, reason: reason(e) });
      await admin
        .from('email_outbox')
        .update({ status: attempts >= 3 ? 'failed' : 'queued', attempts, error: reason(e) })
        .eq('id', r.id);
    }
  }
  return { processed };
}
