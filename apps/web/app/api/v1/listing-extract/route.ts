import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { cleanExtraction } from '@checkcar/schemas';
import { getServerSupabase } from '@/lib/supabase/server';
import { supabaseConfig } from '@/lib/supabase/config';
import { EXTRACT_PROMPT_VERSION, getVisionExtractor } from '@/server/vision';

export const runtime = 'nodejs';
export const maxDuration = 30;

const MAX_IMAGES = 4;
const MAX_BYTES = 4 * 1024 * 1024;
const MIME = new Set(['image/jpeg', 'image/png', 'image/webp']);
const LIMIT_PER_HOUR = 20;

// Limite simple par utilisateur et par instance ; les quotas persistants arrivent avec la phase 6.
const hits = new Map<string, number[]>();
function rateLimited(userId: string) {
  const now = Date.now();
  const recent = (hits.get(userId) ?? []).filter((t) => now - t < 3_600_000);
  recent.push(now);
  hits.set(userId, recent);
  return recent.length > LIMIT_PER_HOUR;
}

const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

/** Web : session en cookies. Mobile : `Authorization: Bearer <jwt Supabase>`. */
async function currentUserId(req: NextRequest): Promise<string | null> {
  const token = req.headers.get('authorization')?.match(/^Bearer (.+)$/)?.[1];
  const c = supabaseConfig();
  if (token && c) {
    const { data } = await createClient(c.url, c.anonKey, {
      auth: { persistSession: false },
    }).auth.getUser(token);
    return data.user?.id ?? null;
  }
  const sb = await getServerSupabase();
  const { data } = (await sb?.auth.getUser()) ?? { data: { user: null } };
  return data.user?.id ?? null;
}

export async function POST(req: NextRequest) {
  const userId = await currentUserId(req);
  if (!userId) return fail('not_authenticated', 401);
  if (rateLimited(userId)) return fail('over_request_rate_limit', 429);

  const extractor = getVisionExtractor();
  if (!extractor) return fail('ai_not_configured', 503);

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

  try {
    const images = await Promise.all(
      files.map(async (f) => ({
        mime: f.type,
        base64: Buffer.from(await f.arrayBuffer()).toString('base64'),
      })),
    );
    const raw = await extractor.extract(images, AbortSignal.timeout(25_000));
    // Les images ne sont ni stockées ni journalisées ici ; seule la sortie validée est renvoyée.
    return NextResponse.json({
      suggestions: cleanExtraction(raw),
      provider: extractor.provider,
      model: extractor.model,
      prompt_version: EXTRACT_PROMPT_VERSION,
    });
  } catch (e) {
    console.error('listing-extract failed', {
      userId,
      reason: e instanceof Error ? e.message : 'unknown',
    });
    return fail('ai_failed', 502);
  }
}
