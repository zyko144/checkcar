import type { Metadata } from 'next';
import Link from 'next/link';
import { ClipboardCheck } from 'lucide-react';
import { listAllVisits, listCases } from '@checkcar/api-client';
import { caseTitle, needsProfessionalAdvice, visitProgress } from '@checkcar/domain';
import { LinkButton } from '@/components/ui/button';
import { Badge, Card, EmptyState, PageHeader } from '@/components/ui/display';
import { getServerSupabase } from '@/lib/supabase/server';

export const metadata: Metadata = { title: 'Checklist / visites' };

export default async function VisitsPage() {
  const sb = await getServerSupabase();
  const [visits, planned] = sb
    ? await Promise.all([
        listAllVisits(sb).catch(() => null),
        listCases(sb, { status: 'open', tracking: 'visit_planned' }).catch(() => []),
      ])
    : [null, []];
  const withVisit = new Set((visits ?? []).map((v) => v.case_id));
  const todo = planned.filter((c) => !withVisit.has(c.id));

  return (
    <>
      <PageHeader
        title="Checklist / visites"
        description="Une checklist courte, étape par étape, pour inspecter une voiture sur place. Elle se lance depuis la fiche d’un véhicule et s’utilise très bien sur téléphone."
      />
      <div className="space-y-10">
        {todo.length > 0 && (
          <section className="space-y-3">
            <h2 className="text-lg font-semibold">Visites prévues, pas encore commencées</h2>
            <ul className="grid gap-3 sm:grid-cols-2">
              {todo.map((c) => (
                <li key={c.id}>
                  <Card className="flex items-center justify-between gap-3">
                    <span className="font-medium">{caseTitle(c)}</span>
                    <LinkButton href={`/vehicles/${c.id}#visite`} variant="dark" size="sm">
                      Commencer
                    </LinkButton>
                  </Card>
                </li>
              ))}
            </ul>
          </section>
        )}
        <section className="space-y-3">
          <h2 className="text-lg font-semibold">Vos visites</h2>
          {visits === null ? (
            <EmptyState
              icon={ClipboardCheck}
              title="Chargement impossible"
              description="Vérifiez votre connexion puis rechargez la page."
            />
          ) : visits.length === 0 ? (
            <EmptyState
              icon={ClipboardCheck}
              title="Aucune visite pour l’instant"
              description="Ouvrez la fiche d’un véhicule et touchez « Faire la visite » : documents, extérieur, intérieur, moteur, essai routier, puis les points de vigilance du modèle."
              action={<LinkButton href="/vehicles">Choisir un véhicule</LinkButton>}
            />
          ) : (
            <ul className="grid gap-3 sm:grid-cols-2">
              {visits.map((v) => {
                const items = v.visit_items.map((i) => ({ ...i, item_key: '', step: '' }));
                const p = visitProgress(items);
                return (
                  <li key={v.id}>
                    <Link
                      href={`/vehicles/${v.case_id}#visite`}
                      className="block rounded-lg focus-visible:outline-2"
                    >
                      <Card className="lift space-y-2 hover:border-primary/50">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-medium">{caseTitle(v.vehicle_cases)}</span>
                          <Badge tone={v.completed_at ? 'success' : 'info'}>
                            {v.completed_at ? 'Terminée' : 'En cours'}
                          </Badge>
                        </div>
                        <div className="h-2 overflow-hidden rounded-full bg-bg-elevated">
                          <div className="h-full bg-action" style={{ width: `${p.percent}%` }} />
                        </div>
                        <p className="text-sm text-muted">
                          {p.done}/{p.total} points · {p.issues} problème(s) · commencée le{' '}
                          {new Date(v.started_at).toLocaleDateString('fr-FR')}
                        </p>
                        {p.issues >= 3 && needsProfessionalAdvice(items) && (
                          <p className="text-xs text-danger">
                            Plusieurs problèmes : avis d’un professionnel recommandé.
                          </p>
                        )}
                      </Card>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
