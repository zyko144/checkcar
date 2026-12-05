import { NextResponse, type NextRequest } from 'next/server';
import { cleanExtraction } from '@checkcar/schemas';
import { requestSupabase } from '@/server/auth';
import { aiQuotaExceeded, recordAiUsage } from '@/server/ai-usage';
import { reason } from '@/server/log';
import { attemptSignal, EXTRACT_PROMPT_VERSION, getVisionExtractors } from '@/server/vision';

export const runtime = 'nodejs';
export const maxDuration = 30;

const MAX_IMAGES = 4;
const MAX_BYTES = 4 * 1024 * 1024;
const MIME = new Set(['image/jpeg', 'image/png', 'image/webp']);
const LIMIT_PER_HOUR = 20;

// Limite par instance (rapide) + quota persistant via ai_usage (toutes instances).
const hits = new Map<string, number[]>();
function rateLimited(userId: string) {
  const now = Date.now();
  const recent = (hits.get(userId) ?? []).filter((t) => now - t < 3_600_000);
  recent.push(now);
  hits.set(userId, recent);
  return recent.length > LIMIT_PER_HOUR;
}

const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

export async function POST(req: NextRequest) {
  const userId = (await requestSupabase(req))?.userId;
  if (!userId) return fail('not_authenticated', 401);
  if (rateLimited(userId) || (await aiQuotaExceeded(userId, 'listing_extract', LIMIT_PER_HOUR)))
    return fail('over_request_rate_limit', 429);

  const extractors = getVisionExtractors();
  if (!extractors.length) return fail('ai_not_configured', 503);

  let files: File[];
  try {
    files = (await req.formData()).getAll('images').filter((f): f is File => f instanceof File);
  } catch {
    return fail('image_invalid', 400);
  }
  if (
    files.length < 1 ||
    files.length > MAX_IMAGES ||
    files.some((f) => !MIME.has(f.type) || f.size > MAX_BYTES)
  )
    return fail('image_invalid', 400);

  const images = await Promise.all(
    files.map(async (f) => ({
      mime: f.type,
      base64: Buffer.from(await f.arrayBuffer()).toString('base64'),
    })),
  );
  const deadline = AbortSignal.timeout(27_000);
  // Fournisseurs essayés dans l'ordre : un quota gratuit atteint bascule sur le suivant.
  for (const ex of extractors) {
    const started = Date.now();
    try {
      const raw = await ex.extract(images, attemptSignal(deadline));
      void recordAiUsage({
        feature: 'listing_extract',
        provider: ex.provider,
        model: ex.model,
        ok: true,
        started,
        userId,
      });
      // Les images ne sont ni stockées ni journalisées ici ; seule la sortie validée est renvoyée.
      return NextResponse.json({
        suggestions: cleanExtraction(raw),
        provider: ex.provider,
        model: ex.model,
        prompt_version: EXTRACT_PROMPT_VERSION,
      });
    } catch (e) {
      void recordAiUsage({
        feature: 'listing_extract',
        provider: ex.provider,
        model: ex.model,
        ok: false,
        started,
        error: reason(e),
        userId,
      });
      if (deadline.aborted) break;
    }
  }
  return fail('ai_failed', 502);
}
