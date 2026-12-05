import type { Metadata } from 'next';
import { adminHealth } from '@checkcar/api-client';
import { AdminNav } from '@/components/ops/admin-nav';
import { StatTile } from '@/components/pro/stat-tile';
import { Badge, Card, PageHeader } from '@/components/ui/display';
import { getServerSupabase } from '@/lib/supabase/server';

export const metadata: Metadata = { title: 'Administration — santé' };

const env = (k: string) => !!process.env[k];

export default async function AdminHome() {
  const sb = await getServerSupabase();
  const h = sb ? await adminHealth(sb).catch(() => null) : null;
  const n = (k: string) => Number(h?.[k] ?? 0);
  const services: [string, boolean, string][] = [
    ['Base de données', !!h, 'Supabase (eu-west-1)'],
    [
      'Clé serveur Supabase',
      env('SUPABASE_SECRET_KEY') || env('SUPABASE_SERVICE_ROLE_KEY'),
      'Analyses, e-mails, suivi IA',
    ],
    [
      'IA (Gemini / Groq / OpenAI)',
      env('GEMINI_API_KEY') || env('GROQ_API_KEY') || env('OPENAI_API_KEY'),
      'Lecture de captures, inspection, résumé',
    ],
    [
      'Paiements Stripe',
      env('STRIPE_SECRET_KEY') && env('STRIPE_WEBHOOK_SECRET'),
      'Checkout + webhook',
    ],
    ['E-mails (Resend)', env('RESEND_API_KEY'), 'Sinon : journalisés sans envoi'],
    ['Tâche planifiée', env('CRON_SECRET'), 'Envoi des e-mails, alertes'],
  ];
  const byModel =
    (h?.ai_by_model_7d as {
      feature: string;
      provider: string;
      model: string;
      calls: number;
      errors: number;
      avg_ms: number;
    }[]) ?? [];
  const lastErrors =
    (h?.ai_last_errors as {
      feature: string;
      provider: string;
      model: string;
      error: string;
      created_at: string;
    }[]) ?? [];
  const perDay = (h?.analyses_per_day as { day: string; n: number }[]) ?? [];
  const max = Math.max(1, ...perDay.map((d) => d.n));
  return (
    <>
      <PageHeader
        title="Administration"
        description="Santé des services et métriques agrégées (aucune donnée personnelle)."
      />
      <AdminNav current="/admin" />
      {!h ? (
        <Card>Métriques indisponibles.</Card>
      ) : (
        <div className="space-y-8">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatTile
              label="Utilisateurs"
              value={n('users')}
              hint={`+${n('users_7d')} sur 7 jours`}
            />
            <StatTile
              label="Dossiers"
              value={n('cases')}
              hint={`${n('organizations')} organisation(s)`}
            />
            <StatTile
              label="Analyses (24 h)"
              value={n('analyses_24h')}
              hint={`${n('analyses_failed_24h')} en échec`}
            />
            <StatTile
              label="Appels IA (24 h)"
              value={n('ai_calls_24h')}
              hint={`${n('ai_errors_24h')} erreur(s)`}
            />
            <StatTile label="Tickets ouverts" value={n('tickets_open')} href="/admin/support" />
            <StatTile label="Signalements" value={n('reports_open')} href="/admin/reports" />
            <StatTile
              label="Vérifications en attente"
              value={n('verifications_pending')}
              href="/admin/organizations"
            />
            <StatTile
              label="E-mails en attente"
              value={n('emails_queued')}
              hint={`${n('emails_failed_24h')} en échec (24 h)`}
            />
          </div>

          <section className="space-y-3 rounded-2xl border border-white/5 bg-surface/70 p-5">
            <h2 className="text-lg font-semibold">Services</h2>
            <ul className="divide-y divide-white/5 text-sm">
              {services.map(([name, ok, hint]) => (
                <li key={name} className="flex items-center justify-between gap-3 py-2.5">
                  <span>
                    {name} <span className="text-muted">· {hint}</span>
                  </span>
                  <Badge tone={ok ? 'success' : 'warning'}>
                    {ok ? 'Configuré' : 'Non configuré'}
                  </Badge>
                </li>
              ))}
            </ul>
          </section>

          <section className="space-y-3 rounded-2xl border border-white/5 bg-surface/70 p-5">
            <h2 className="text-lg font-semibold">Analyses par jour (14 j)</h2>
            {perDay.length === 0 ? (
              <p className="text-sm text-muted">Aucune analyse.</p>
            ) : (
              <div className="flex h-32 items-end gap-1.5">
                {perDay.map((d) => (
                  <div
                    key={d.day}
                    className="flex flex-1 flex-col items-center gap-1"
                    title={`${d.day} : ${d.n}`}
                  >
                    <div
                      className="w-full rounded-t bg-action"
                      style={{ height: `${(d.n / max) * 100}%` }}
                    />
                    <span className="text-[10px] text-muted">{d.day.slice(8, 10)}</span>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="space-y-3 rounded-2xl border border-white/5 bg-surface/70 p-5">
            <h2 className="text-lg font-semibold">IA : volume, latence, erreurs (7 j)</h2>
            {byModel.length === 0 ? (
              <p className="text-sm text-muted">
                Aucun appel enregistré (nécessite la clé serveur Supabase).
              </p>
            ) : (
              <table className="w-full text-sm">
                <thead className="text-left text-muted">
                  <tr>
                    <th className="py-1 font-normal">Fonction</th>
                    <th className="font-normal">Modèle</th>
                    <th className="text-right font-normal">Appels</th>
                    <th className="text-right font-normal">Erreurs</th>
                    <th className="text-right font-normal">Moy.</th>
                  </tr>
                </thead>
                <tbody>
                  {byModel.map((m) => (
                    <tr key={`${m.feature}${m.model}`} className="border-t border-white/5">
                      <td className="py-2">{m.feature}</td>
                      <td>
                        {m.provider} · {m.model}
                      </td>
                      <td className="text-right tabular-nums">{m.calls}</td>
                      <td className={`text-right tabular-nums ${m.errors ? 'text-warning' : ''}`}>
                        {m.errors}
                      </td>
                      <td className="text-right tabular-nums">{m.avg_ms} ms</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            {lastErrors.length > 0 && (
              <details className="text-sm">
                <summary className="cursor-pointer text-muted">Dernières erreurs</summary>
                <ul className="mt-2 space-y-1 text-xs text-muted">
                  {lastErrors.map((e, i) => (
                    <li key={i}>
                      {new Date(e.created_at).toLocaleString('fr-FR')} · {e.feature} · {e.model} ·{' '}
                      {e.error}
                    </li>
                  ))}
                </ul>
              </details>
            )}
            <p className="text-xs text-muted">
              Coût : les clés gratuites Gemini/Groq n’ont pas de facturation ; le volume ci-dessus
              sert à surveiller les quotas.
            </p>
          </section>
        </div>
      )}
    </>
  );
}
