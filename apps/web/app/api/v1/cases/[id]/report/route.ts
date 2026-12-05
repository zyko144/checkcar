import { NextResponse, type NextRequest } from 'next/server';
import { CASE_FIELDS, caseTitle, type CaseValues } from '@checkcar/domain';
import {
  fieldProvenance,
  getCase,
  knowledgeForCase,
  latestAnalysis,
  latestVisit,
  listDocuments,
} from '@checkcar/api-client';
import { requestSupabase } from '@/server/auth';
import { buildCaseReportPdf } from '@/server/report-pdf';

export const runtime = 'nodejs';
export const maxDuration = 20;

/** Rapport PDF du dossier : généré à la volée avec les droits de l'appelant (RLS), jamais mis en cache ni stocké. */
export async function GET(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const caller = await requestSupabase(req);
  if (!caller) return NextResponse.json({ error: 'not_authenticated' }, { status: 401 });
  const detail = await getCase(caller.sb, id).catch(() => null);
  if (!detail) return NextResponse.json({ error: 'not_found' }, { status: 404 });

  const [documents, watch, analysis, visit] = await Promise.all([
    listDocuments(caller.sb, id).catch(() => []),
    knowledgeForCase(caller.sb, id).catch(() => []),
    latestAnalysis(caller.sb, id).catch(() => null),
    latestVisit(caller.sb, id).catch(() => null),
  ]);
  const values = Object.fromEntries(CASE_FIELDS.map((f) => [f, detail.case[f]])) as CaseValues;
  const pdf = await buildCaseReportPdf({
    title: caseTitle(values),
    generatedAt: new Date(),
    values,
    provenance: Object.fromEntries(CASE_FIELDS.map((f) => [f, fieldProvenance(detail, f)])),
    documents,
    watchPoints: watch.map((k) => ({
      title: k.title,
      severity: k.severity,
      match: k.match,
      sources: k.knowledge_sources
        .filter((s) => s.qualified)
        .map((s) => ({ publisher: s.publisher, url: s.url })),
    })),
    analysis: analysis?.status === 'succeeded' ? analysis.result : null,
    visit: visit && {
      started_at: visit.started_at,
      completed_at: visit.completed_at,
      items: visit.visit_items,
    },
  });
  const name = `checkcar-${
    caseTitle(values)
      .normalize('NFD')
      .replace(/[^\w]+/g, '-')
      .replace(/^-|-$/g, '')
      .toLowerCase() || 'dossier'
  }.pdf`;
  return new NextResponse(Buffer.from(pdf), {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `${req.nextUrl.searchParams.get('inline') ? 'inline' : 'attachment'}; filename="${name}"`,
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
