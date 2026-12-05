'use client';

import { useEffect, useState } from 'react';
import { Plus, X } from 'lucide-react';
import { formatPrice, negotiationPlan, PLAN_MIN_COMPARABLES } from '@checkcar/domain';
import { cn } from '@/lib/cn';
import { Button } from '../ui/button';

type Peer = { id: string; title: string; price: number };

const VERDICT = {
  below: { label: 'Sous les annonces comparables', cls: 'text-success' },
  fair: { label: 'Dans la moyenne des annonces comparables', cls: 'text-primary-light' },
  above: { label: 'Au-dessus des annonces comparables', cls: 'text-warning' },
} as const;

function Stat({ value, label, accent }: { value: string; label: string; accent?: boolean }) {
  return (
    <div className="text-center">
      <p className={cn('text-lg font-bold tabular-nums sm:text-xl', accent && 'text-success')}>
        {value}
      </p>
      <p className="text-sm text-muted">{label}</p>
    </div>
  );
}

/** Plan de négociation : uniquement à partir de prix d'annonces comparables (dossiers + saisis). */
export function NegotiationPlanCard({
  caseId,
  asking,
  peers,
}: {
  caseId: string;
  asking: number | null;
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
  const all = [...peers.map((p) => p.price), ...manual];
  const plan = negotiationPlan(asking, all);

  function add(e: React.FormEvent) {
    e.preventDefault();
    const n = Math.round(Number(input.replace(/[\s  €]/g, '').replace(',', '.')));
    if (n >= 100 && n <= 10_000_000) save([...manual, n].slice(-20));
    setInput('');
  }

  return (
    <section className="space-y-4 rounded-2xl border border-border bg-bg-elevated/60 p-5">
      <div>
        <p className="text-sm text-muted">Prix</p>
        <h3 className="text-2xl font-bold tracking-tight sm:text-3xl">Ton plan de négociation</h3>
      </div>

      <div className="space-y-5 rounded-2xl border border-border bg-gradient-to-b from-surface to-bg p-5">
        <div className="flex justify-end">
          <div className="text-center">
            <p className="text-sm text-muted">Prix affiché</p>
            <p className="text-2xl font-bold tabular-nums text-warning">
              {asking != null ? formatPrice(asking) : 'Inconnu'}
            </p>
          </div>
        </div>
        <div className="relative px-1" aria-hidden>
          <div className="h-3 rounded-full bg-gradient-to-r from-success via-warning to-danger opacity-90" />
          {plan && asking != null && (
            <div
              className="absolute -top-1.5 h-6 w-1 rounded-full bg-warning shadow-[0_0_10px_var(--cc-warning)]"
              style={{ left: `calc(${plan.position * 100}% - 2px)` }}
            />
          )}
        </div>

        {plan ? (
          <>
            <div className="grid grid-cols-3 gap-2">
              <Stat value={formatPrice(plan.low)} label="Moins cher" />
              <Stat value={formatPrice(plan.median)} label="Prix médian" />
              <Stat value={formatPrice(plan.high)} label="Plus cher" />
            </div>
            {asking != null && (
              <p className={cn('text-center text-sm font-medium', VERDICT[plan.verdict].cls)}>
                {VERDICT[plan.verdict].label}
              </p>
            )}
            <div className="border-t border-border pt-4">
              <p className="mb-3 text-lg font-semibold">Offre conseillée</p>
              <div className="grid grid-cols-3 gap-2">
                <Stat value={formatPrice(plan.firstOffer)} label="Première offre" accent />
                <Stat
                  value={`${formatPrice(plan.zone[0])}–${formatPrice(plan.zone[1])}`}
                  label="Zone d’accord"
                />
                <Stat value={formatPrice(plan.max)} label="Maximum" />
              </div>
            </div>
            <p className="text-xs text-muted">
              Calculé sur {plan.count} annonce(s) comparable(s) que vous avez fournies : première
              offre = quart le moins cher, maximum = prix médian (jamais au-dessus du prix affiché).
              Ce n’est pas une cote officielle.
            </p>
          </>
        ) : (
          <p className="text-center text-sm text-muted">
            Ajoutez au moins {PLAN_MIN_COMPARABLES} prix d’annonces comparables (même modèle,
            motorisation, année et kilométrage proches) pour obtenir le plan chiffré. Aucun chiffre
            n’est inventé.
          </p>
        )}
      </div>

      <div className="space-y-2">
        <p className="text-sm font-medium">Annonces comparables ({all.length})</p>
        <div className="flex flex-wrap gap-2">
          {peers.map((p) => (
            <span
              key={p.id}
              className="rounded-full border border-border bg-surface px-3 py-1 text-sm"
            >
              {p.title} · {formatPrice(p.price)}
            </span>
          ))}
          {manual.map((n, i) => (
            <span
              key={`${n}-${i}`}
              className="inline-flex items-center gap-1 rounded-full border border-primary/40 bg-primary/10 px-3 py-1 text-sm"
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
        <form onSubmit={add} className="flex gap-2">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            inputMode="numeric"
            placeholder="Prix d’une annonce comparable, ex. 13 500"
            aria-label="Prix d’une annonce comparable"
            className="h-10 min-w-0 flex-1 rounded-md border border-border bg-bg-elevated px-3 text-sm focus:border-primary focus:outline-none"
          />
          <Button type="submit" variant="dark">
            <Plus className="size-4" aria-hidden /> Ajouter
          </Button>
        </form>
        <p className="text-xs text-muted">
          Astuce : ouvrez « Annonces similaires moins chères » ci-dessous et notez quelques prix.
          Vos dossiers du même modèle sont repris automatiquement.
        </p>
      </div>
    </section>
  );
}
