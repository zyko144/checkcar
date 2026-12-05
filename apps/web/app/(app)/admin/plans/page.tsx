import type { Metadata } from 'next';
import { AdminNav } from '@/components/ops/admin-nav';
import { AdapterToggle, PlanEditor } from '@/components/ops/client';
import { Badge, PageHeader } from '@/components/ui/display';
import { getServerSupabase } from '@/lib/supabase/server';

export const metadata: Metadata = { title: 'Administration — offres' };

export default async function AdminPlans() {
  const sb = await getServerSupabase();
  const [{ data: plans }, { data: adapters }] = sb
    ? await Promise.all([
        sb.from('plans').select('id, name, price_cents_month, is_public, limits').order('sort'),
        sb.from('listing_adapters').select('key, label, status, kind, collection_rules'),
      ])
    : [{ data: [] }, { data: [] }];
  return (
    <>
      <PageHeader
        title="Offres et adaptateurs"
        description="Prix et limites modifiables sans redéploiement. Chaque modification est journalisée."
      />
      <AdminNav current="/admin/plans" />
      <div className="space-y-10">
        <section className="grid gap-5 lg:grid-cols-2">
          {(plans ?? []).map((p) => (
            <PlanEditor key={p.id} plan={p as never} />
          ))}
        </section>
        <section className="space-y-3">
          <h2 className="text-lg font-semibold">Adaptateurs d’annonces</h2>
          <ul className="divide-y divide-white/5 rounded-2xl border border-white/5 bg-surface/70">
            {(adapters ?? []).map((a) => (
              <li
                key={a.key}
                className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm"
              >
                <span>
                  <span className="font-medium">{a.label}</span>{' '}
                  <span className="text-muted">· {a.kind}</span>
                  {a.collection_rules && (
                    <span className="block text-xs text-muted">{a.collection_rules}</span>
                  )}
                </span>
                <span className="flex items-center gap-2">
                  <Badge tone={a.status === 'active' ? 'success' : 'neutral'}>
                    {a.status === 'active' ? 'Actif' : 'Désactivé'}
                  </Badge>
                  {a.key !== 'manual-entry' && (
                    <AdapterToggle k={a.key} active={a.status === 'active'} />
                  )}
                </span>
              </li>
            ))}
          </ul>
          <p className="text-xs text-muted">
            Aucun adaptateur de scraping n’existe : seules des sources autorisées peuvent être
            activées.
          </p>
        </section>
      </div>
    </>
  );
}
