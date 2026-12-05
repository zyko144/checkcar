import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/site';

/** Seules les pages publiques sont indexables ; l'espace connecté, l'API et les liens de partage privés ne le sont pas. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: [
        '/api/',
        '/s/',
        '/dashboard',
        '/vehicles',
        '/settings',
        '/admin',
        '/pro',
        '/support',
        '/notifications',
        '/mfa',
        '/billing',
      ],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
