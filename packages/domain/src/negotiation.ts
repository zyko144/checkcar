/**
 * Plan de négociation chiffré, calculé UNIQUEMENT à partir de prix d'annonces comparables fournis
 * par l'utilisateur (ses dossiers, annonces trouvées). Aucune source de marché n'est simulée.
 */
export const PLAN_MIN_COMPARABLES = 3;

export type NegotiationPlan = {
  count: number;
  low: number;
  median: number;
  high: number;
  firstOffer: number;
  zone: [number, number];
  max: number;
  /** Position du prix affiché sur la barre (0 = moins cher, 1 = plus cher), bornée. */
  position: number;
  verdict: 'below' | 'fair' | 'above';
};

const round50 = (n: number) => Math.round(n / 50) * 50;
const quantile = (sorted: number[], q: number) => {
  const pos = (sorted.length - 1) * q;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  return sorted[lo]! + (sorted[hi]! - sorted[lo]!) * (pos - lo);
};

/**
 * Méthode : quartiles des prix comparables. Première offre = 1er quartile, zone d'accord = du 1er quartile
 * (+ un tiers de l'écart) à la médiane, maximum conseillé = médiane (jamais au-dessus du prix affiché).
 */
export function negotiationPlan(
  asking: number | null | undefined,
  comparables: number[],
): NegotiationPlan | null {
  const prices = comparables
    .filter((p) => Number.isFinite(p) && p >= 100 && p <= 10_000_000)
    .sort((a, b) => a - b);
  if (prices.length < PLAN_MIN_COMPARABLES) return null;
  const low = prices[0]!;
  const high = prices[prices.length - 1]!;
  const q1 = quantile(prices, 0.25);
  const median = quantile(prices, 0.5);
  const cap = asking && asking > 0 ? asking : Infinity;
  const max = round50(Math.min(median, cap));
  const firstOffer = round50(Math.min(q1, max));
  const zoneLow = round50(Math.min(q1 + (median - q1) / 3, max));
  const span = Math.max(1, Math.max(high, asking ?? high) - Math.min(low, asking ?? low));
  const base = Math.min(low, asking ?? low);
  const position = asking ? Math.min(1, Math.max(0, (asking - base) / span)) : 0.5;
  const verdict = !asking
    ? 'fair'
    : asking < q1
      ? 'below'
      : asking > quantile(prices, 0.75)
        ? 'above'
        : 'fair';
  return {
    count: prices.length,
    low: round50(low),
    median: round50(median),
    high: round50(high),
    firstOffer,
    zone: [zoneLow, max],
    max,
    position,
    verdict,
  };
}

export type NegotiationStrategy = {
  asking: number;
  discountPct: number;
  firstOffer: number;
  zone: [number, number];
  max: number;
  basis: 'arguments' | 'comparables';
  count: number;
};

const roundPrice = (n: number) =>
  n >= 10_000 ? Math.round(n / 100) * 100 : Math.round(n / 50) * 50;

/**
 * Proposition de stratégie à partir du prix affiché et des arguments du dossier (pas une cote) :
 * argument fort = 4 %, argument = 2 %, marge totale bornée entre 3 % et 15 %.
 * Avec au moins 3 annonces comparables, le plan fondé sur ces annonces prime.
 */
export function negotiationStrategy(
  asking: number | null | undefined,
  points: { strength: 'strong' | 'medium' }[],
  comparables: number[] = [],
): NegotiationStrategy | null {
  if (!asking || asking < 100) return null;
  const plan = negotiationPlan(asking, comparables);
  if (plan) {
    return {
      asking,
      discountPct: Math.round((1 - plan.max / asking) * 100),
      firstOffer: plan.firstOffer,
      zone: plan.zone,
      max: plan.max,
      basis: 'comparables',
      count: plan.count,
    };
  }
  const d = Math.min(
    0.15,
    Math.max(
      0.03,
      points.reduce((s, p) => s + (p.strength === 'strong' ? 0.04 : 0.02), 0),
    ),
  );
  return {
    asking,
    discountPct: Math.round(d * 100),
    firstOffer: roundPrice(asking * (1 - d - 0.04)),
    zone: [roundPrice(asking * (1 - d)), roundPrice(asking * (1 - d / 2))],
    max: roundPrice(asking * (1 - d / 3)),
    basis: 'arguments',
    count: points.length,
  };
}
