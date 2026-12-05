import { serviceSupabase } from './auth';
import { log } from './log';

/** Trace volume, latence et erreurs des appels IA (sans contenu). Silencieux si le service n'est pas configuré. */
export async function recordAiUsage(u: {
  feature: 'listing_extract' | 'photo_inspection' | 'analysis' | 'histovec_extract';
  provider: string;
  model: string;
  ok: boolean;
  started: number;
  error?: string;
  userId?: string | null;
}) {
  log(u.ok ? 'info' : 'warn', `ai.${u.feature}`, {
    provider: u.provider,
    model: u.model,
    ok: u.ok,
    ms: Date.now() - u.started,
    error: u.error,
  });
  const admin = serviceSupabase();
  if (!admin) return;
  await admin
    .from('ai_usage')
    .insert({
      feature: u.feature,
      provider: u.provider,
      model: u.model,
      ok: u.ok,
      latency_ms: Date.now() - u.started,
      error: u.error?.slice(0, 120) ?? null,
      user_id: u.userId ?? null,
    })
    .then(
      () => {},
      () => {},
    );
}

/** Quota persistant (toutes instances) : appels IA réussis d’N utilisateur sur la dernière heure (les replis en échec ne comptent pas). */
export async function aiQuotaExceeded(
  userId: string,
  feature: 'listing_extract' | 'photo_inspection' | 'histovec_extract',
  perHour: number,
) {
  const admin = serviceSupabase();
  if (!admin) return false; // la limite en mémoire reste active
  const { count } = await admin
    .from('ai_usage')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId)
    .eq('feature', feature)
    .eq('ok', true)
    .gte('created_at', new Date(Date.now() - 3_600_000).toISOString());
  return (count ?? 0) >= perHour;
}
