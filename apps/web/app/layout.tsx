import type { Metadata, Viewport } from 'next';
import { toCssVars } from '@checkcar/design-tokens';
import { ToastProvider } from '@/components/ui/toast';
import { SITE_URL } from '@/lib/site';
import './globals.css';

export const metadata: Metadata = {
  title: {
    default: 'Veyro — Achetez votre voiture d’occasion en connaissance de cause',
    template: '%s · Veyro',
  },
  description:
    'Comprenez ce que vous achetez, sachez quoi vérifier et gardez toutes les informations au même endroit.',
  metadataBase: new URL(SITE_URL),
  applicationName: 'Veyro',
  openGraph: {
    type: 'website',
    locale: 'fr_FR',
    siteName: 'Veyro',
    title: 'Veyro — Achetez votre voiture d’occasion en connaissance de cause',
    description:
      'Dossier, analyse prudente, visite guidée et rapport pour acheter une voiture d’occasion sereinement.',
    images: [{ url: '/brand/checkcar-hero.webp' }],
  },
  twitter: { card: 'summary_large_image' },
};

export const viewport: Viewport = { themeColor: '#080B11', colorScheme: 'dark' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <head>
        <style dangerouslySetInnerHTML={{ __html: toCssVars() }} />
      </head>
      <body>
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-surface focus:px-3 focus:py-2"
        >
          Aller au contenu
        </a>
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
