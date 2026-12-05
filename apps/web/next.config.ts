import type { NextConfig } from 'next';

// CSP : uniquement nos origines + Supabase (API, temps réel, fichiers). 'unsafe-inline' reste nécessaire aux scripts d'amorçage de Next.
const supabase =
  process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, '') || 'https://*.supabase.co';
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${process.env.NODE_ENV === 'development' ? " 'unsafe-eval'" : ''} https://vercel.live`,
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob: ${supabase}`,
  "font-src 'self' data:",
  `connect-src 'self' ${supabase} ${supabase.replace(/^https/, 'wss')}`,
  'frame-src https://vercel.live',
  "frame-ancestors 'none'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join('; ');

const config: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  transpilePackages: [
    '@checkcar/api-client',
    '@checkcar/design-tokens',
    '@checkcar/domain',
    '@checkcar/schemas',
  ],
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Content-Security-Policy', value: csp },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
        ],
      },
    ];
  },
};

export default config;
