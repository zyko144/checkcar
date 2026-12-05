import { NextResponse, type NextRequest } from 'next/server';
import { getServerSupabase } from '@/lib/supabase/server';
import { ACTIVE_ORG_COOKIE } from '@/lib/supabase/config';

export async function POST(req: NextRequest) {
  const sb = await getServerSupabase();
  await sb?.auth.signOut();
  const res = NextResponse.redirect(new URL('/', req.url), { status: 303 });
  res.cookies.delete(ACTIVE_ORG_COOKIE);
  return res;
}
