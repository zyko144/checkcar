import { serviceSupabase } from './auth';
import { log } from './log';

/** Trace volume, latence et erreurs des appels IA (sans contenu). Silencieux si le service n'est pas configuré. */
export async function recordAiUsage(u: {
  feature: 'listing_extract' | 'photo_inspection' | 'analysis';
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
