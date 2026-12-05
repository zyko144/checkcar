/** Configuration publique Supabase (clé anon, protégée par RLS). `null` = non configuré : aucune fausse auth. */
export function supabaseConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  return url && anonKey ? { url, anonKey } : null;
}

/** Pages réservées aux utilisateurs connectés. */
export const PROTECTED_PREFIXES = [
  '/dashboard',
  '/analyze',
  '/vehicles',
  '/compare',
  '/visits',
  '/documents',
  '/knowledge',
  '/settings',
  '/pro',
  '/admin',
  '/support',
  '/notifications',
  '/billing',
  '/mfa',
  '/histovec',
];

export const isProtectedPath = (path: string) =>
  PROTECTED_PREFIXES.some((p) => path === p || path.startsWith(`${p}/`));

/** Empêche les redirections ouvertes : seuls les chemins internes sont acceptés. */
export function safeNext(next: string | null | undefined, fallback = '/dashboard') {
  return next && next.startsWith('/') && !next.startsWith('//') && !next.startsWith('/\\')
    ? next
    : fallback;
}

export const ACTIVE_ORG_COOKIE = 'cc_org';
