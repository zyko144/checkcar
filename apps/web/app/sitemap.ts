import type { MetadataRoute } from 'next';
import { LEGAL } from '@/lib/legal';
import { SITE_URL } from '@/lib/site';
import { publicGuides } from '@/server/public-knowledge';

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const guides = await publicGuides();
  return [
    { url: `${SITE_URL}/`, changeFrequency: 'weekly', priority: 1 },
    { url: `${SITE_URL}/pricing`, changeFrequency: 'monthly' },
    { url: `${SITE_URL}/guides`, changeFrequency: 'weekly', priority: 0.8 },
    ...guides.map((g) => ({
      url: `${SITE_URL}/guides/${g.id}`,
      lastModified: g.updated_at ? new Date(g.updated_at) : undefined,
      priority: 0.7,
    })),
    ...Object.keys(LEGAL).map((k) => ({
      url: `${SITE_URL}/legal/${k}`,
      changeFrequency: 'yearly' as const,
      priority: 0.2,
    })),
  ];
}
