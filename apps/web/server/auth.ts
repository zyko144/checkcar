import type { NextRequest } from 'next/server';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { getServerSupabase } from '@/lib/supabase/server';
import { supabaseConfig } from '@/lib/supabase/config';

/**
 * Client Supabase porteur de l'identité de l'appelant (RLS appliquée).
 * Web : session en cookies. Mobile : `Authorization: Bearer <jwt Supabase>`.
 */
export async function requestSupabase(
  req: NextRequest,
): Promise<{ sb: SupabaseClient; userId: string } | null> {
  const c = supabaseConfig();
  if (!c) return null;
  const token = req.headers.get('authorization')?.match(/^Bearer (.+)$/)?.[1];
  if (token) {
    const sb = createClient(c.url, c.anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { Authorization: `Bearer ${token}` } },
    });
    const { data } = await sb.auth.getUser(token);
    return data.user ? { sb, userId: data.user.id } : null;
  }
  const sb = await getServerSupabase();
  const { data } = (await sb?.auth.getUser()) ?? { data: { user: null } };
  return sb && data.user ? { sb: sb as unknown as SupabaseClient, userId: data.user.id } : null;
}

/** Client « service » (contourne la RLS) : uniquement pour les fonctions réservées au serveur. `null` = non configuré. */
export function serviceSupabase(env: NodeJS.ProcessEnv = process.env): SupabaseClient | null {
  const c = supabaseConfig();
  const key = env.SUPABASE_SECRET_KEY || env.SUPABASE_SERVICE_ROLE_KEY;
  return c && key
    ? createClient(c.url, key, { auth: { persistSession: false, autoRefreshToken: false } })
    : null;
}
