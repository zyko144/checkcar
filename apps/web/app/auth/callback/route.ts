import { NextResponse, type NextRequest } from 'next/server';
import type { EmailOtpType } from '@supabase/supabase-js';
import { getServerSupabase } from '@/lib/supabase/server';
import { safeNext } from '@/lib/supabase/config';

/** Lien reçu par e-mail (confirmation d'inscription, réinitialisation de mot de passe, invitation). */
export async function GET(req: NextRequest) {
  const { searchParams, origin } = req.nextUrl;
  const next = safeNext(searchParams.get('next'));
  const sb = await getServerSupabase();
  if (!sb) return NextResponse.redirect(`${origin}/login?reason=not_configured`);

  const code = searchParams.get('code');
  const tokenHash = searchParams.get('token_hash');
  const type = searchParams.get('type') as EmailOtpType | null;

  const { error } = code
    ? await sb.auth.exchangeCodeForSession(code)
    : tokenHash && type
      ? await sb.auth.verifyOtp({ token_hash: tokenHash, type })
      : { error: new Error('missing_code') };

  return NextResponse.redirect(error ? `${origin}/login?error=link_invalid` : `${origin}${next}`);
}
