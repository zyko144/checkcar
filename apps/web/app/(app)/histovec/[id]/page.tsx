import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, FileClock } from 'lucide-react';
import { getCase, getHistovec } from '@checkcar/api-client';
import { caseTitle, formatKm, formatPrice } from '@checkcar/domain';
import { HistovecPanel } from '@/components/cases/histovec-panel';
import { PageHeader } from '@/components/ui/display';
import { getServerSupabase } from '@/lib/supabase/server';

export const metadata: Metadata = { title: 'HistoVec' };

export default async function HistovecCase({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const sb = await getServerSupabase();
  if (!sb || !/^[0-9a-f-]{36}$/.test(id)) notFound();
  const [detail, histovec] = await Promise.all([
    getCase(sb, id).catch(() => null),
    getHistovec(sb, id).catch(() => null),
  ]);
  if (!detail) notFound();
  const c = detail.case;
  return (
    <>
      <Link
        href="/histovec"
        className="mb-4 inline-flex items-center gap-1 text-sm text-muted hover:text-text"
      >
        <ArrowLeft className="size-4" aria-hidden /> HistoVec
      </Link>
      <PageHeader
        title={
          <span className="flex items-center gap-3">
            <FileClock className="size-7 shrink-0 text-primary-light" aria-hidden />
            <span className="min-w-0 break-words">{caseTitle(c)}</span>
          </span>
        }
        description={
          [
            c.mileage_km != null ? formatKm(c.mileage_km) : null,
            c.price_eur != null ? formatPrice(c.price_eur) : null,
          ]
            .filter(Boolean)
            .join(' · ') || undefined
        }
        actions={
          <Link href={`/vehicles/${c.id}`} className="text-sm text-primary-light hover:underline">
            Ouvrir le dossier
          </Link>
        }
      />
      <HistovecPanel
        caseId={c.id}
        values={{
          first_registration_date: c.first_registration_date,
          year: c.year,
          mileage_km: c.mileage_km,
          fuel: c.fuel,
        }}
        initial={histovec}
        canWrite={detail.canWrite}
      />
    </>
  );
}
