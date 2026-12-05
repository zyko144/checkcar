import Link from 'next/link';
import { Camera, Heart } from 'lucide-react';
import {
  caseCompleteness,
  caseTitle,
  CASE_FIELD_LABEL,
  COMPLETENESS_LABEL,
  formatKm,
  formatPrice,
  PROVENANCE_LABEL,
  TRACKING_STATUS_LABEL,
  type Completeness,
  type Provenance,
} from '@checkcar/domain';
import type { CaseListItem } from '@checkcar/api-client';
import { Badge, Card, type Tone } from '../ui/display';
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

export function CaseCard({ c }: { c: CaseListItem }) {
  const comp = caseCompleteness(c, c.photoCount);
  return (
    <Link href={`/vehicles/${c.id}`} className="block rounded-lg focus-visible:outline-2">
      <Card className="h-full transition-colors hover:border-primary/50">
        <div className="mb-3 flex items-start justify-between gap-2">
          <h3 className="font-semibold leading-snug">{caseTitle(c)}</h3>
          {c.saved && (
            <Heart className="size-4 shrink-0 fill-primary text-primary" aria-label="Favori" />
          )}
        </div>
        <p className="text-lg font-semibold tabular-nums">{formatPrice(c.price_eur)}</p>
        <p className="text-sm text-muted">
          {formatKm(c.mileage_km)} · {c.year ?? 'année à confirmer'}
        </p>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {c.status === 'draft' && <Badge tone="neutral">Brouillon</Badge>}
          <Badge tone="info">{TRACKING_STATUS_LABEL[c.tracking_status]}</Badge>
          {c.organization_id && <Badge tone="neutral">Pro</Badge>}
          {c.photoCount > 0 && (
            <span className="inline-flex items-center gap-1 text-xs text-muted">
              <Camera className="size-3.5" aria-hidden /> {c.photoCount}
            </span>
          )}
        </div>
        {c.favoriteNote && (
          <p className="mt-2 line-clamp-2 text-xs text-muted">📝 {c.favoriteNote}</p>
        )}
        <div className="mt-4">
          <CompletenessMeter c={comp} compact />
        </div>
      </Card>
    </Link>
  );
}
