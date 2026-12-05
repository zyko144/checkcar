import { createClient } from '@supabase/supabase-js';
import { getSharedReport } from '@checkcar/api-client';
import { supabaseConfig } from '@/lib/supabase/config';

const TOKEN = /^[A-Za-z0-9_-]{30,60}$/;

/** Lecture d'un lien de partage avec la clé publique (aucune session) : seule la fonction share_link_payload est accessible. */
export async function loadShared(token: string) {
  const c = supabaseConfig();
  if (!c || !TOKEN.test(token)) return null;
  const sb = createClient(c.url, c.anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return getSharedReport(sb, token).catch(() => null);
}
