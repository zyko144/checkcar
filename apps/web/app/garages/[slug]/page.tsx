import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { BadgeCheck, ExternalLink, MapPin, Phone } from 'lucide-react';
import { createClient } from '@supabase/supabase-js';
import { getPublicGarage, orgPhotoUrl } from '@checkcar/api-client';
import { Logo } from '@/components/logo';
import { ReportButton } from '@/components/ops/client';
import { supabaseConfig } from '@/lib/supabase/config';

async function load(slug: string) {
  const c = supabaseConfig();
  if (!c || !/^[a-z0-9-]{3,60}$/.test(slug)) return null;
  const sb = createClient(c.url, c.anonKey, { auth: { persistSession: false } });
  const g = await getPublicGarage(sb, slug).catch(() => null);
  return g ? { g, photo: g.photo_path ? orgPhotoUrl(sb, g.photo_path) : null } : null;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const r = await load((await params).slug);
  return { title: r ? `${r.g.name} — professionnel vérifié` : 'Garage' };
}

export default async function GaragePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const r = await load(slug);
  if (!r) notFound();
  const { g, photo } = r;
  return (
    <main className="mx-auto max-w-3xl space-y-8 px-4 py-8">
      <div className="ambient" aria-hidden />
      <Link href="/">
        <Logo />
      </Link>
      <article className="overflow-hidden rounded-2xl border border-white/5 bg-surface/70">
        <div className="relative aspect-[21/9] bg-black">
          {photo && (
            // eslint-disable-next-line @next/next/no-img-element -- image publique stockée
            <img src={photo} alt={`Photo de ${g.name}`} className="size-full object-cover" />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/90 to-transparent" />
          <div className="absolute bottom-4 left-5 right-5">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-success/20 px-3 py-1 text-xs font-semibold text-success">
              <BadgeCheck className="size-4" aria-hidden /> Professionnel vérifié par CheckCar
            </span>
            <h1 className="mt-2 text-3xl font-bold text-white">{g.name}</h1>
          </div>
        </div>
        <div className="space-y-5 p-6">
          {g.description && <p className="leading-relaxed">{g.description}</p>}
          <ul className="space-y-2 text-sm">
            {g.address && (
              <li className="flex gap-2">
                <MapPin className="size-4 shrink-0 text-primary-light" aria-hidden /> {g.address},{' '}
                {g.postal_code} {g.city}
              </li>
            )}
            {g.phone_public && (
              <li className="flex gap-2">
                <Phone className="size-4 shrink-0 text-primary-light" aria-hidden />
                <a href={`tel:${g.phone_public.replace(/\s/g, '')}`} className="hover:underline">
                  {g.phone_public}
                </a>
              </li>
            )}
            {g.website && (
              <li className="flex gap-2">
                <ExternalLink className="size-4 shrink-0 text-primary-light" aria-hidden />
                <a
                  href={g.website}
                  target="_blank"
                  rel="noopener noreferrer nofollow"
                  className="text-primary-light hover:underline"
                >
                  {g.website.replace(/^https?:\/\//, '')}
                </a>
              </li>
            )}
          </ul>
          <p className="text-xs text-muted">
            {g.legal_name} · SIRET {g.siret} · vérifié le{' '}
            {g.verified_at ? new Date(g.verified_at).toLocaleDateString('fr-FR') : '—'}. La
            vérification porte sur l’existence de l’entreprise, pas sur l’état des véhicules vendus.
          </p>
          <ReportButton targetType="organization" targetId={slug} />
        </div>
      </article>
    </main>
  );
}
