'use client';

import { useEffect, useState } from 'react';
import { Plus, Sparkles, X } from 'lucide-react';
import {
  formatPrice,
  negotiationStrategy,
  PLAN_MIN_COMPARABLES,
  type NegotiationPoint,
} from '@checkcar/domain';
import { Badge } from '../ui/display';

type Peer = { id: string; title: string; price: number };

function Stat({ value, label, accent }: { value: string; label: string; accent?: boolean }) {
  return (
    <div className="text-center">
      <p
        className={`text-base font-bold tabular-nums sm:text-lg ${accent ? 'text-primary-light' : ''}`}
      >
        {value}
      </p>
      <p className="text-xs text-muted">{label}</p>
    </div>
  );
}

/** Plan de négociation compact : montants proposés à partir du prix affiché et des arguments (ou d'annonces comparables). */
export function NegotiationCard({
  caseId,
  asking,
  points,
  script,
  peers,
}: {
  caseId: string;
  asking: number | null;
  points: NegotiationPoint[];
  script?: string;
  peers: Peer[];
}) {
  const key = `cc-comparables-${caseId}`;
  const [manual, setManual] = useState<number[]>([]);
  const [input, setInput] = useState('');
  useEffect(() => {
    try {
      const v = JSON.parse(localStorage.getItem(key) ?? '[]');
      // eslint-disable-next-line react-hooks/set-state-in-effect -- reprise d'une saisie locale au montage
      if (Array.isArray(v)) setManual(v.filter((n) => typeof n === 'number'));
    } catch {}
  }, [key]);
  const save = (next: number[]) => {
    setManual(next);
    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch {}
  };
  const comps = [...peers.map((p) => p.price), ...manual];
  const s = negotiationStrategy(asking, points, comps);
  const pos = s
    ? Math.min(1, Math.max(0, (s.asking - s.firstOffer) / Math.max(1, s.asking - s.firstOffer)))
    : 1;

  return (
    <section className="space-y-5 rounded-2xl border border-white/5 bg-surface/70 p-5">
      <div className="flex items-end justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-wide text-muted">Prix</p>
          <h3 className="text-xl font-bold tracking-tight sm:text-2xl">Ton plan de négociation</h3>
        </div>
        <div className="text-right">
          <p className="text-xs text-muted">Prix affiché</p>
          <p className="text-xl font-bold tabular-nums text-warning">
            {asking != null ? formatPrice(asking) : 'Inconnu'}
          </p>
        </div>
      </div>

      {!s ? (
        <p className="text-sm text-muted">Renseignez le prix affiché pour obtenir un plan.</p>
      ) : (
        <>
          <div className="relative" aria-hidden>
            <div className="h-2.5 rounded-full bg-gradient-to-r from-success via-warning to-danger" />
            <div
              className="absolute -top-1.5 h-5.5 w-1 rounded-full bg-warning"
              style={{ left: `calc(${pos * 100}% - 2px)` }}
            />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <Stat value={formatPrice(s.firstOffer)} label="Première offre" accent />
            <Stat
              value={`${formatPrice(s.zone[0])} – ${formatPrice(s.zone[1])}`}
              label="Zone d’accord"
            />
            <Stat value={formatPrice(s.max)} label="Maximum" />
          </div>
          <p className="text-center text-xs text-muted">
            {s.basis === 'comparables'
              ? `Calculé sur ${s.count} annonces comparables.`
              : `Marge visée ≈ ${s.discountPct} %, d’après ${s.count} argument(s) du dossier. Proposition CheckCar, pas une cote.`}
          </p>
        </>
      )}

      {points.length > 0 && (
        <div className="space-y-3">
          <p className="text-sm font-semibold">Pourquoi tu peux négocier</p>
          <ul className="space-y-2.5">
            {points.slice(0, 4).map((p) => (
              <li key={p.argument} className="flex gap-3 text-sm">
                <span
                  className={`mt-1.5 size-2 shrink-0 rounded-full ${p.strength === 'strong' ? 'bg-primary' : 'bg-primary-light/50'}`}
                />
                <span>
                  <span className="font-medium">{p.argument}</span>
                  <span className="block text-muted">{p.based_on}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {(script || points[0]) && (
        <div className="space-y-2 rounded-xl bg-primary/10 p-4">
          <p className="flex items-center gap-2 text-sm font-semibold">
            Quoi dire{' '}
            {script && (
              <Badge tone="warning">
                <Sparkles className="size-3" aria-hidden /> IA
              </Badge>
            )}
          </p>
          <p className="text-sm leading-relaxed">{script ?? `« ${points[0]!.how_to_say} »`}</p>
        </div>
      )}

      <details className="group text-sm">
        <summary className="cursor-pointer text-muted hover:text-text">
          Affiner avec des annonces comparables ({comps.length})
        </summary>
        <div className="mt-3 space-y-2">
          <div className="flex flex-wrap gap-2">
            {peers.map((p) => (
              <span key={p.id} className="rounded-full bg-bg-elevated px-3 py-1">
                {p.title} · {formatPrice(p.price)}
              </span>
            ))}
            {manual.map((n, i) => (
              <span
                key={`${n}-${i}`}
                className="inline-flex items-center gap-1 rounded-full bg-primary/15 px-3 py-1"
              >
                {formatPrice(n)}
                <button
                  type="button"
                  aria-label={`Retirer ${formatPrice(n)}`}
                  onClick={() => save(manual.filter((_, j) => j !== i))}
                  className="text-muted hover:text-text"
                >
                  <X className="size-3.5" />
                </button>
              </span>
            ))}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const n = Math.round(Number(input.replace(/[\s  €]/g, '').replace(',', '.')));
              if (n >= 100 && n <= 10_000_000) save([...manual, n].slice(-20));
              setInput('');
            }}
            className="flex gap-2"
          >
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              inputMode="numeric"
              placeholder="Prix d’une annonce similaire"
              aria-label="Prix d’une annonce comparable"
              className="h-10 min-w-0 flex-1 rounded-md border border-border bg-bg-elevated px-3 focus:border-primary focus:outline-none"
            />
            <button
              type="submit"
              className="btn-sheen inline-flex h-10 items-center gap-1 rounded-md border border-white/10 bg-black px-4 text-white"
            >
              <Plus className="size-4" aria-hidden /> Ajouter
            </button>
          </form>
          <p className="text-xs text-muted">
            Dès {PLAN_MIN_COMPARABLES} annonces, le plan se base sur leurs prix.
          </p>
        </div>
      </details>
    </section>
  );
}
