import { NextResponse, type NextRequest } from 'next/server';
import { serviceSupabase } from '@/server/auth';
import { verifyUnsubscribe } from '@/server/email';

export const runtime = 'nodejs';

/** Désinscription en un clic des e-mails non essentiels (lien signé, sans connexion). */
export async function GET(req: NextRequest) {
  const u = req.nextUrl.searchParams.get('u') ?? '';
  const t = req.nextUrl.searchParams.get('t') ?? '';
  const admin = serviceSupabase();
  const ok = /^[0-9a-f-]{36}$/.test(u) && verifyUnsubscribe(u, t) && !!admin;
  if (ok) {
    const { data } = await admin!.from('profiles').select('preferences').eq('id', u).maybeSingle();
    await admin!
      .from('profiles')
      .update({
        preferences: {
          ...((data?.preferences as object) ?? {}),
          email_product: false,
          marketing: false,
        },
      })
      .eq('id', u);
  }
  return new NextResponse(
    `<!doctype html><html lang="fr"><body style="background:#000;color:#F4F7FB;font-family:system-ui;display:grid;place-items:center;min-height:100vh;margin:0"><div style="text-align:center;max-width:420px;padding:24px"><h1>${ok ? 'C’est fait' : 'Lien invalide'}</h1><p style="color:#9AA8BA">${ok ? 'Vous ne recevrez plus nos e-mails non essentiels. Les e-mails liés à la sécurité, au support et à l’abonnement restent envoyés.' : 'Ce lien de désinscription n’est pas valide. Gérez vos préférences dans Paramètres.'}</p></div></body></html>`,
    {
      status: ok ? 200 : 400,
      headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' },
    },
  );
}
