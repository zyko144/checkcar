import { NextResponse, type NextRequest } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { isProtectedPath, supabaseConfig } from '@/lib/supabase/config';

/** Rafraîchit la session Supabase à chaque requête et protège l'espace connecté. */
export async function proxy(req: NextRequest) {
  const path = req.nextUrl.pathname;
  const toLogin = (params: Record<string, string>) => {
    const url = req.nextUrl.clone();
    url.pathname = '/login';
    url.search = new URLSearchParams(params).toString();
    return NextResponse.redirect(url);
  };

  const c = supabaseConfig();
  if (!c)
    return isProtectedPath(path) ? toLogin({ reason: 'not_configured' }) : NextResponse.next();

  let res = NextResponse.next({ request: req });
  const sb = createServerClient(c.url, c.anonKey, {
    cookies: {
      getAll: () => req.cookies.getAll(),
      setAll: (list) => {
        list.forEach(({ name, value }) => req.cookies.set(name, value));
        res = NextResponse.next({ request: req });
        list.forEach(({ name, value, options }) => res.cookies.set(name, value, options));
      },
    },
  });

  const {
    data: { user },
  } = await sb.auth.getUser();

  if (!user && isProtectedPath(path)) return toLogin({ next: path });
  if (user && (path === '/login' || path === '/signup')) {
    const url = req.nextUrl.clone();
    url.pathname = '/dashboard';
    url.search = '';
    return NextResponse.redirect(url);
  }
  return res;
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)',
  ],
};
