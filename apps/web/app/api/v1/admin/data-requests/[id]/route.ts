import { NextResponse, type NextRequest } from 'next/server';
import { requestSupabase, serviceSupabase } from '@/server/auth';
import { deleteAccount } from '@/server/gdpr';
import { log, reason } from '@/server/log';

export const runtime = 'nodejs';
const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

/** Traitement d'une demande RGPD par un administrateur : suppression définitive ou refus motivé. Journalisé. */
export async function POST(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const caller = await requestSupabase(req);
  if (!caller) return fail('not_authenticated', 401);
  const { data: isAdmin } = await caller.sb.rpc('has_platform_role', { r: 'admin' });
  if (!isAdmin) return fail('forbidden', 403);
  const admin = serviceSupabase();
  if (!admin) return fail('service_unavailable', 503);

  const { id } = await ctx.params;
  const body = (await req.json().catch(() => ({}))) as { action?: string; note?: string };
  const { data: r } = await admin
    .from('data_requests')
    .select('id, user_id, type, status')
    .eq('id', id)
    .maybeSingle();
  if (!r || !['pending', 'processing'].includes(r.status)) return fail('not_found', 404);
  const audit = (action: string, metadata: Record<string, unknown>) =>
    admin.from('audit_logs').insert({
      actor_id: caller.userId,
      action,
      target_type: 'user',
      target_id: r.user_id,
      metadata,
    });

  if (body.action === 'reject') {
    const note = (body.note ?? '').trim();
    if (note.length < 5) return fail('reason_required', 400);
    await admin
      .from('data_requests')
      .update({ status: 'rejected', completed_at: new Date().toISOString() })
      .eq('id', id);
    await audit('data_request.rejected', { type: r.type, note: note.slice(0, 300) });
    return NextResponse.json({ ok: true });
  }
  if (body.action !== 'delete' || r.type !== 'deletion') return fail('invalid_action', 400);
  if (r.user_id === caller.userId) return fail('cannot_target_self', 400);

  await admin.from('data_requests').update({ status: 'processing' }).eq('id', id);
  try {
    await audit('account.deleted', { request: id }); // avant : la demande disparaît avec le compte
    const res = await deleteAccount(admin, r.user_id);
    log('info', 'gdpr.account_deleted', res);
    return NextResponse.json({ ok: true, ...res });
  } catch (e) {
    await admin.from('data_requests').update({ status: 'pending' }).eq('id', id);
    const msg = reason(e);
    log('error', 'gdpr.delete_failed', { reason: msg });
    return fail(
      msg === 'last_owner' ? 'last_owner' : 'delete_failed',
      msg === 'last_owner' ? 409 : 500,
    );
  }
}
