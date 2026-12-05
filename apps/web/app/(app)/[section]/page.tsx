import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { SectionPlaceholder } from '@/components/section-placeholder';
import { APP_SECTIONS } from '@/lib/nav';

export const dynamicParams = false;
export const generateStaticParams = () =>
  APP_SECTIONS.filter(
    (s) =>
      !['dashboard', 'settings', 'analyze', 'vehicles', 'knowledge', 'compare'].includes(s.slug),
  ).map((s) => ({
    section: s.slug,
  }));

type P = { params: Promise<{ section: string }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { section } = await params;
  return { title: APP_SECTIONS.find((s) => s.slug === section)?.label };
}

export default async function SectionPage({ params }: P) {
  const { section } = await params;
  const s = APP_SECTIONS.find((x) => x.slug === section);
  if (!s) notFound();
  return <SectionPlaceholder section={s} />;
}
