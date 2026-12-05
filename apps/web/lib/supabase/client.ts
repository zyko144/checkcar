'use client';

import { createBrowserClient } from '@supabase/ssr';
import type { SupabaseClient } from '@supabase/supabase-js';
import { supabaseConfig } from './config';

let client: SupabaseClient | null = null;

/** Client navigateur (session en cookies, partagée avec le serveur). `null` si Supabase n'est pas configuré. */
export function getBrowserSupabase(): SupabaseClient | null {
  const c = supabaseConfig();
  if (!c) return null;
  return (client ??= createBrowserClient(c.url, c.anonKey));
}
