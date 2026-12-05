import { NextResponse, type NextRequest } from 'next/server';
import { flushEmails } from '@/server/email';
import { serviceSupabase } from '@/server/auth';
import { log } from '@/server/log';
import { runRetention } from '@/server/retention';

export const runtime = 'nodejs';

/** Tâche planifiée quotidienne (Vercel Cron) : conservation des comptes inactifs, envoi des e-mails en attente, alertes. */
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get('authorization') !== `Bearer ${secret}`)
    return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  const admin = serviceSupabase();
  const retention = admin ? await runRetention(admin) : null;
  const r = await flushEmails(50);
  if (admin) {
    const since = new Date(Date.now() - 864e5).toISOString();
    const [{ count: failedAnalyses }, { count: aiErrors }, { count: mailErrors }] =
      await Promise.all([
        admin
          .from('analysis_runs')
          .select('id', { count: 'exact', head: true })
          .eq('status', 'failed')
          .gte('started_at', since),
        admin
          .from('ai_usage')
          .select('id', { count: 'exact', head: true })
          .eq('ok', false)
          .gte('created_at', since),
        admin
          .from('email_outbox')
          .select('id', { count: 'exact', head: true })
          .eq('status', 'failed')
          .gte('created_at', since),
      ]);
    const alert = (failedAnalyses ?? 0) >= 5 || (aiErrors ?? 0) >= 20 || (mailErrors ?? 0) >= 5;
    if (alert) {
      log('error', 'ops.alert', { failedAnalyses, aiErrors, mailErrors });
      if (process.env.ALERT_WEBHOOK_URL)
        await fetch(process.env.ALERT_WEBHOOK_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text: `CheckCar : ${failedAnalyses} analyses en échec, ${aiErrors} erreurs IA, ${mailErrors} e-mails en échec (24 h).`,
          }),
        }).catch(() => {});
    }
  }
  return NextResponse.json({ ...r, retention });
}
