import { NextResponse } from 'next/server';
import { caseTitle } from '@checkcar/domain';
import { buildCaseReportPdf } from '@/server/report-pdf';
import { loadShared } from '@/server/shared';

export const runtime = 'nodejs';

/** PDF d'un rapport partagé : mêmes sections que la page du lien, rien de plus. */
export async function GET(_req: Request, ctx: { params: Promise<{ token: string }> }) {
  const r = await loadShared((await ctx.params).token);
  if (!r) return NextResponse.json({ error: 'share_unavailable' }, { status: 404 });
  const sec = new Set(r.sections);
  const values = r.values ?? r.vehicle;
  const pdf = await buildCaseReportPdf({
    title: caseTitle(values),
    generatedAt: new Date(),
    values,
    provenance: r.provenance
      ? Object.fromEntries(
          Object.keys(values).map((k) => [
            k,
            r.provenance![k as keyof typeof r.provenance] ?? 'user_input',
          ]),
        )
      : {},
    documents: r.documents?.map((d) => ({ ...d, file_name: 'document fourni' })) ?? [],
    watchPoints: (r.analysis?.known_watch_points ?? []).map((w) => ({
      title: w.title,
      severity: w.severity,
      match: w.applicability === 'confirmed' ? 'specific' : 'general',
      sources: w.source_refs,
    })),
    analysis: r.analysis ?? null,
    visit: r.visit ?? null,
    hidden: (['vehicle', 'documents', 'analysis', 'visit'] as const).filter((s) => !sec.has(s)),
  });
  return new NextResponse(Buffer.from(pdf), {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': 'attachment; filename="checkcar-rapport.pdf"',
      'Cache-Control': 'private, no-store',
      'Referrer-Policy': 'no-referrer',
      'X-Robots-Tag': 'noindex',
    },
  });
}
