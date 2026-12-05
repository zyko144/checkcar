import type { Metadata } from 'next';
import Link from 'next/link';
import { Scale } from 'lucide-react';
import { compareData, listCases } from '@checkcar/api-client';
import {
  bestByCriterion,
  caseCompleteness,
  caseTitle,
  COMPARE_CRITERIA,
  COMPARE_MAX,
  COMPARE_MIN,
  DOCUMENT_TYPE_LABEL,
  FUEL_LABEL,
  GEARBOX_LABEL,
  KEY_DOCUMENTS,
  rankCases,
  SEVERITY_LABEL,
  formatKm,
  formatPrice,
  type CompareCriterion,
  type CompareRow,
} from '@checkcar/domain';
import { LinkButton } from '@/components/ui/button';
import { Badge, Card, EmptyState, PageHeader } from '@/components/ui/display';
import { getServerSupabase } from '@/lib/supabase/server';
import { cn } from '@/lib/cn';

export const metadata: Metadata = { title: 'Comparateur' };

type SP = { ids?: string | string[] } & Partial<Record<`w_${CompareCriterion}`, string>>;
const UUID = /^[0-9a-f-]{36}$/i;
const unknown = <span className="text-muted italic">Inconnu</span>;

export default async function ComparePage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const sb = await getServerSupabase();
  const ids = [
    ...new Set(
      [sp.ids ?? []]
        .flat()
        .flatMap((x) => x.split(','))
        .filter((x) => UUID.test(x)),
    ),
  ].slice(0, COMPARE_MAX);
  if (!sb) return null;

  if (ids.length < COMPARE_MIN) {
    const cases = await listCases(sb, { status: 'open' }).catch(() => []);
    return (
      <>
        <PageHeader
          title="Comparateur"
          description={`Choisissez ${COMPARE_MIN} à ${COMPARE_MAX} véhicules.`}
        />
        {cases.length < COMPARE_MIN ? (
          <EmptyState
            icon={Scale}
            title="Pas assez de dossiers"
            description="Il faut au moins deux dossiers pour comparer."
            action={<LinkButton href="/analyze">Analyser une voiture</LinkButton>}
          />
        ) : (
          <form action="/compare" className="space-y-4">
            <ul className="grid gap-2 sm:grid-cols-2">
              {cases.map((c) => (
                <li key={c.id}>
                  <label className="flex cursor-pointer items-center gap-3 rounded-md border border-border p-3 hover:border-primary/50">
                    <input
                      type="checkbox"
                      name="ids"
                      value={c.id}
                      defaultChecked={ids.includes(c.id)}
                      className="size-5 accent-[var(--color-action)]"
                    />
                    <span>
                      <span className="block font-medium">{caseTitle(c)}</span>
                      <span className="text-sm text-muted">
                        {formatPrice(c.price_eur)} · {formatKm(c.mileage_km)}
                        {c.saved ? ' · ♥' : ''}
                      </span>
                    </span>
                  </label>
                </li>
              ))}
            </ul>
            <button
              type="submit"
              className="h-11 rounded-md bg-action px-5 font-medium text-on-action hover:bg-action-hover"
            >
              Comparer la sélection
            </button>
            <p className="text-xs text-muted">
              Au-delà de {COMPARE_MAX}, seuls les {COMPARE_MAX} premiers sont comparés.
            </p>
          </form>
        )}
      </>
    );
  }

  const data = await compareData(sb, ids).catch(() => []);
  const rows: CompareRow[] = data.map((c) => ({
    id: c.id,
    title: caseTitle(c),
    price_eur: c.price_eur,
    mileage_km: c.mileage_km,
    year: c.year,
    completeness: caseCompleteness(c, c.photoCount).percent,
    documentTypes: c.documentTypes,
  }));
  const weights = Object.fromEntries(
    COMPARE_CRITERIA.map((k) => [
      k.key,
      Math.min(3, Math.max(0, Number(sp[`w_${k.key}`]) || 0)),
    ]).filter(([, w]) => (w as number) > 0),
  ) as Partial<Record<CompareCriterion, number>>;
  const ranking = Object.keys(weights).length ? rankCases(rows, weights) : null;
  const best = Object.fromEntries(
    COMPARE_CRITERIA.map((k) => [k.key, bestByCriterion(rows, k.key) ?? []]),
  );
  const mark = (crit: CompareCriterion, id: string) =>
    best[crit]?.includes(id) ? 'font-semibold text-success' : '';

  const line = (label: string, cell: (c: (typeof data)[number]) => React.ReactNode) => (
    <tr className="border-t border-border">
      <th
        scope="row"
        className="sticky left-0 bg-bg py-2 pr-4 text-left text-sm font-normal text-muted"
      >
        {label}
      </th>
      {data.map((c) => (
        <td key={c.id} className="min-w-44 px-3 py-2 align-top text-sm">
          {cell(c)}
        </td>
      ))}
    </tr>
  );

  return (
    <>
      <PageHeader
        title="Comparateur"
        description="En vert : le meilleur sur la ligne parmi les valeurs connues. Une valeur inconnue n’est jamais comptée comme bonne."
        actions={
          <LinkButton href="/compare" variant="secondary">
            Changer la sélection
          </LinkButton>
        }
      />
      {data.length < COMPARE_MIN ? (
        <EmptyState
          icon={Scale}
          title="Comparaison impossible"
          description="Ces dossiers sont introuvables ou ne vous sont plus accessibles."
        />
      ) : (
        <div className="space-y-6">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse">
              <thead>
                <tr>
                  <td />
                  {data.map((c) => (
                    <th key={c.id} scope="col" className="px-3 pb-2 text-left align-bottom">
                      <Link href={`/vehicles/${c.id}`} className="font-semibold hover:underline">
                        {caseTitle(c)}
                      </Link>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {line('Prix', (c) =>
                  c.price_eur != null ? (
                    <span className={mark('price_eur', c.id)}>{formatPrice(c.price_eur)}</span>
                  ) : (
                    unknown
                  ),
                )}
                {line('Kilométrage', (c) =>
                  c.mileage_km != null ? (
                    <span className={mark('mileage_km', c.id)}>{formatKm(c.mileage_km)}</span>
                  ) : (
                    unknown
                  ),
                )}
                {line('Année', (c) =>
                  c.year != null ? <span className={mark('year', c.id)}>{c.year}</span> : unknown,
                )}
                {line('Motorisation', (c) => c.engine ?? unknown)}
                {line('Carburant', (c) => (c.fuel ? FUEL_LABEL[c.fuel] : unknown))}
                {line('Boîte', (c) => (c.gearbox ? GEARBOX_LABEL[c.gearbox] : unknown))}
                {line('Puissance', (c) => (c.power_hp != null ? `${c.power_hp} ch` : unknown))}
                {line('Complétude du dossier', (c) => {
                  const p = rows.find((r) => r.id === c.id)!.completeness;
                  return <span className={mark('completeness', c.id)}>{p} %</span>;
                })}
                {line('Documents clés', (c) => (
                  <ul className="space-y-0.5">
                    {KEY_DOCUMENTS.map((d) => (
                      <li key={d} className={c.documentTypes.includes(d) ? '' : 'text-muted'}>
                        {c.documentTypes.includes(d) ? '✓' : '✗ manquant :'}{' '}
                        {DOCUMENT_TYPE_LABEL[d]}
                      </li>
                    ))}
                  </ul>
                ))}
                {line('Points de vigilance sourcés', (c) =>
                  c.watch.length ? (
                    <ul className="space-y-1">
                      {c.watch.map((w) => (
                        <li key={w.id}>
                          <Link href={`/knowledge/${w.id}`} className="hover:underline">
                            {w.title}
                          </Link>{' '}
                          <Badge
                            tone={
                              w.severity === 'high'
                                ? 'danger'
                                : w.severity === 'medium'
                                  ? 'warning'
                                  : 'neutral'
                            }
                          >
                            {SEVERITY_LABEL[w.severity]}
                          </Badge>
                          {w.match === 'general' && (
                            <span className="text-xs text-muted"> (version à confirmer)</span>
                          )}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <span className="text-muted">
                      Aucune fiche publiée (information insuffisante)
                    </span>
                  ),
                )}
                {line('Coût d’usage / consommation', () => (
                  <span className="text-muted">Non affiché : pas de donnée fiable disponible</span>
                ))}
              </tbody>
            </table>
          </div>

          <Card className="space-y-4">
            <div>
              <h2 className="text-lg font-semibold">Classement selon vos priorités (facultatif)</h2>
              <p className="text-sm text-muted">
                Donnez un poids de 0 à 3 aux critères qui comptent pour vous. Aucun classement n’est
                calculé si une donnée choisie est inconnue.
              </p>
            </div>
            <form action="/compare" className="flex flex-wrap items-end gap-3">
              {ids.map((id) => (
                <input key={id} type="hidden" name="ids" value={id} />
              ))}
              {COMPARE_CRITERIA.map((k) => (
                <label key={k.key} className="space-y-1 text-sm">
                  <span className="block">{k.label}</span>
                  <select
                    name={`w_${k.key}`}
                    defaultValue={String(weights[k.key] ?? 0)}
                    className="h-10 rounded-md border border-border bg-bg px-2"
                  >
                    {[0, 1, 2, 3].map((w) => (
                      <option key={w} value={w}>
                        {w === 0 ? 'Ignoré' : `Poids ${w}`}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
              <button
                type="submit"
                className="h-10 rounded-md border border-border px-4 text-sm hover:text-text"
              >
                Calculer
              </button>
            </form>
            {ranking?.status === 'unavailable' && (
              <div className="rounded-md border border-warning/50 p-3 text-sm">
                <p className="font-medium">{ranking.reason}</p>
                <ul className="mt-1 list-disc pl-5 text-muted">
                  {ranking.missing.map((m) => (
                    <li key={m.id}>
                      {m.title} :{' '}
                      {m.criteria
                        .map((c) => COMPARE_CRITERIA.find((x) => x.key === c)!.label.toLowerCase())
                        .join(', ')}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {ranking?.status === 'ok' && (
              <div className="space-y-2">
                <ol className="space-y-1">
                  {ranking.scores.map((s, i) => (
                    <li
                      key={s.id}
                      className={cn('flex items-center gap-3 text-sm', i === 0 && 'font-semibold')}
                    >
                      <span className="w-10 tabular-nums">{s.score}/100</span> {s.title}
                    </li>
                  ))}
                </ol>
                <p className="text-xs text-muted">
                  Pondérations :{' '}
                  {Object.entries(ranking.weights)
                    .map(([k, w]) => `${COMPARE_CRITERIA.find((x) => x.key === k)!.label} × ${w}`)
                    .join(', ')}
                  .
                </p>
                <ul className="list-disc pl-5 text-xs text-muted">
                  {ranking.limits.map((l) => (
                    <li key={l}>{l}</li>
                  ))}
                </ul>
              </div>
            )}
          </Card>
        </div>
      )}
    </>
  );
}
