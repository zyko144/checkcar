import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { SectionPlaceholder } from '@/components/section-placeholder';
import { PRO_SECTIONS } from '@/lib/nav';

export const dynamicParams = false;
export const generateStaticParams = () =>
  PRO_SECTIONS.filter(
    (s) => s.slug && !['team', 'fleet', 'shared', 'stats', 'settings'].includes(s.slug),
  ).map((s) => ({ section: s.slug }));

type P = { params: Promise<{ section: string }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { section } = await params;
  return { title: PRO_SECTIONS.find((s) => s.slug === section)?.label };
}

export default async function ProSectionPage({ params }: P) {
  const { section } = await params;
  const s = PRO_SECTIONS.find((x) => x.slug === section);
  if (!s) notFound();
  return <SectionPlaceholder section={s} />;
}
