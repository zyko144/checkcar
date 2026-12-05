import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { KnowledgeBody, SeverityBadge } from '@/components/knowledge/bits';
import { Card } from '@/components/ui/display';
import { publicGuide } from '@/server/public-knowledge';

export const revalidate = 3600;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const k = await publicGuide((await params).id);
  if (!k) return { title: 'Guide introuvable' };
  return {
    title: k.title,
    description: k.summary.slice(0, 160),
    alternates: { canonical: `/guides/${k.id}` },
    openGraph: { title: k.title, description: k.summary.slice(0, 160), type: 'article' },
  };
}

export default async function GuidePage({ params }: { params: Promise<{ id: string }> }) {
  const k = await publicGuide((await params).id);
  if (!k) notFound();
  return (
    <main id="main" className="mx-auto max-w-3xl px-4 py-10">
      <Link
        href="/guides"
        className="mb-6 inline-flex items-center gap-1 text-sm text-muted hover:text-text"
      >
        <ArrowLeft className="size-4" aria-hidden /> Tous les guides
      </Link>
      <div className="mb-6 space-y-2">
        <SeverityBadge s={k.severity} />
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{k.title}</h1>
      </div>
      <Card>
        <KnowledgeBody k={k} />
      </Card>
      <p className="mt-6 text-sm text-muted">
        Information générale, pas un conseil juridique personnalisé.{' '}
        <Link href="/signup" className="text-primary-light hover:underline">
          Préparez votre achat avec Veyro
        </Link>
        .
      </p>
    </main>
  );
}
