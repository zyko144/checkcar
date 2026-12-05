import type { MetadataRoute } from 'next';

/**
 * Manifeste PWA. `share_target` : une fois CheckCar installé sur Android, « Partager → CheckCar »
 * depuis l'app Leboncoin / La Centrale ouvre /analyze avec le titre et le lien partagés (ADR-0010).
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'CheckCar',
    short_name: 'CheckCar',
    description:
      'Comprenez ce que vous achetez, sachez quoi vérifier et gardez toutes les informations au même endroit.',
    lang: 'fr',
    start_url: '/dashboard',
    display: 'standalone',
    background_color: '#080B11',
    theme_color: '#080B11',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
    share_target: {
      action: '/analyze',
      method: 'GET',
      enctype: 'application/x-www-form-urlencoded',
      params: { title: 'title', text: 'text', url: 'url' },
    },
  } as MetadataRoute.Manifest;
}
