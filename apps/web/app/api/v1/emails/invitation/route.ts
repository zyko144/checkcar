import { createHash } from 'node:crypto';
import { NextResponse, type NextRequest } from 'next/server';
import { requestSupabase, serviceSupabase } from '@/server/auth';
import { flushEmails } from '@/server/email';

export const runtime = 'nodejs';

/** Envoie l'e-mail d'invitation : l'appelant doit gérer l'organisation et le jeton doit correspondre à une invitation en cours. */
export async function POST(req: NextRequest) {
  const caller = await requestSupabase(req);
  const admin = serviceSupabase();
  if (!caller) return NextResponse.json({ error: 'not_authenticated' }, { status: 401 });
  if (!admin) return NextResponse.json({ error: 'email_not_configured' }, { status: 503 });
  const { token } = (await req.json().catch(() => ({}))) as { token?: string };
  if (!token || token.length > 200) return NextResponse.json({ error: 'invalid' }, { status: 400 });
  const hash = createHash('sha256').update(token).digest('hex');
  const { data: inv } = await admin
    .from('organization_invitations')
    .select('organization_id, email, accepted_at, revoked_at, expires_at, organizations(name)')
    .eq('token_hash', hash)
    .maybeSingle();
  if (!inv || inv.accepted_at || inv.revoked_at || new Date(inv.expires_at) < new Date())
    return NextResponse.json({ error: 'invalid' }, { status: 400 });
  const { data: m } = await caller.sb
    .from('organization_members')
    .select('role')
    .eq('organization_id', inv.organization_id)
    .eq('user_id', caller.userId)
    .eq('status', 'active')
    .maybeSingle();
  if (!m || !['owner', 'admin'].includes(m.role))
    return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  const org = (inv.organizations as unknown as { name: string } | null)?.name ?? '';
  await admin.from('email_outbox').insert({
    to_email: inv.email,
    template: 'invitation',
    payload: { org, url: `${req.nextUrl.origin}/invite/${token}` },
  });
  void flushEmails(5);
  return NextResponse.json({ queued: true });
}
