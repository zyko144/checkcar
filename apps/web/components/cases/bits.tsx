import Link from 'next/link';
import { Camera, Car, Heart } from 'lucide-react';
import {
  caseCompleteness,
  caseTitle,
  CASE_FIELD_LABEL,
  COMPLETENESS_LABEL,
  formatKm,
  formatPrice,
  PROVENANCE_LABEL,
  TRACKING_STATUS_LABEL,
  FUEL_LABEL,
  type Completeness,
  type Provenance,
} from '@checkcar/domain';
import type { CaseListItem } from '@checkcar/api-client';
import { Badge, type Tone } from '../ui/display';
import { cn } from '@/lib/cn';

const PROVENANCE_TONE: Record<Provenance, Tone> = {
  user_input: 'info',
  document: 'success',
  external_source: 'neutral',
  ai_inference: 'warning',
  unknown: 'unknown',
};

export function ProvenanceBadge({ p }: { p: Provenance }) {
  return <Badge tone={PROVENANCE_TONE[p]}>{PROVENANCE_LABEL[p]}</Badge>;
}

/** Jauge de complétude du dossier — jamais présentée comme un indicateur de fiabilité. */
export function CompletenessMeter({ c, compact }: { c: Completeness; compact?: boolean }) {
  const tone =
    c.level === 'high' ? 'bg-success' : c.level === 'medium' ? 'bg-warning' : 'bg-danger';
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span className="font-medium">{COMPLETENESS_LABEL[c.level]}</span>
        <span className="tabular-nums text-muted">Complétude {c.percent} %</span>
      </div>
      <div
        className="mt-2 h-2 rounded-full bg-border"
        role="progressbar"
        aria-valuenow={c.percent}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="Complétude du dossier"
      >
        <div
          className={cn('h-2 rounded-full transition-all', tone)}
          style={{ width: `${c.percent}%` }}
        />
      </div>
      {!compact && (
        <p className="mt-2 text-xs text-muted">
          Mesure les informations renseignées dans le dossier, pas l’état du véhicule.
          {c.missingRequired.length > 0 && (
            <>
              {' '}
              À compléter en priorité :{' '}
              {c.missingRequired.map((f) => CASE_FIELD_LABEL[f].toLowerCase()).join(', ')}.
            </>
          )}
        </p>
      )}
    </div>
  );
}

const TRACK_TONE: Record<string, string> = {
  watching: 'bg-primary/20 text-primary-light',
  visit_planned: 'bg-warning/20 text-warning',
  negotiating: 'bg-primary-light/20 text-primary-light',
  bought: 'bg-success/20 text-success',
  dropped: 'bg-surface-hover text-muted',
};

export function CaseCard({ c, cover }: { c: CaseListItem; cover?: string }) {
  const comp = caseCompleteness(c, c.photoCount);
  return (
    <Link
      href={`/vehicles/${c.id}`}
      className="group block h-full rounded-xl focus-visible:outline-2"
    >
      <article className="lift flex h-full flex-col overflow-hidden rounded-xl border border-border bg-surface hover:border-primary/50">
        <div className="relative aspect-[16/9] overflow-hidden bg-gradient-to-br from-primary/25 via-bg-elevated to-bg">
          {cover ? (
            // eslint-disable-next-line @next/next/no-img-element -- URL signée temporaire
            <img
              src={cover}
              alt=""
              loading="lazy"
              className="size-full object-cover transition-transform duration-500 group-hover:scale-105"
            />
          ) : (
            <div className="grid size-full place-items-center">
              <Car
                className="size-12 text-primary-light/60 transition-transform duration-500 group-hover:scale-110"
                aria-hidden
              />
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/10 to-transparent" />
          <span
            className={`absolute left-3 top-3 rounded-full px-2.5 py-1 text-xs font-medium backdrop-blur ${TRACK_TONE[c.tracking_status] ?? ''}`}
          >
            {TRACKING_STATUS_LABEL[c.tracking_status]}
          </span>
          {c.saved && (
            <span className="absolute right-3 top-3 grid size-8 place-items-center rounded-full bg-black/60 backdrop-blur">
              <Heart className="size-4 fill-primary text-primary" aria-label="Favori" />
            </span>
          )}
          <p className="absolute bottom-3 left-3 text-2xl font-bold tabular-nums text-white drop-shadow">
            {formatPrice(c.price_eur)}
          </p>
          {c.photoCount > 0 && (
            <span className="absolute bottom-3 right-3 inline-flex items-center gap-1 rounded-full bg-black/60 px-2 py-0.5 text-xs text-white backdrop-blur">
              <Camera className="size-3.5" aria-hidden /> {c.photoCount}
            </span>
          )}
        </div>
        <div className="flex flex-1 flex-col gap-2 p-4">
          <h3 className="font-semibold leading-snug">{caseTitle(c)}</h3>
          <div className="flex flex-wrap gap-1.5 text-xs">
            <span className="rounded-md bg-bg-elevated px-2 py-1">{c.year ?? 'Année ?'}</span>
            <span className="rounded-md bg-bg-elevated px-2 py-1">{formatKm(c.mileage_km)}</span>
            {c.fuel && (
              <span className="rounded-md bg-bg-elevated px-2 py-1">{FUEL_LABEL[c.fuel]}</span>
            )}
            {c.status === 'draft' && <Badge tone="neutral">Brouillon</Badge>}
            {c.organization_id && <Badge tone="neutral">Pro</Badge>}
          </div>
          {c.favoriteNote && <p className="line-clamp-2 text-xs text-muted">📝 {c.favoriteNote}</p>}
          <div className="mt-auto pt-2">
            <CompletenessMeter c={comp} compact />
          </div>
        </div>
      </article>
    </Link>
  );
}
