import Link from 'next/link';
import { BookOpen, ExternalLink, ShieldAlert } from 'lucide-react';
import {
  needsRevalidation,
  scopeLabel,
  SEVERITY_LABEL,
  KNOWLEDGE_STATUS_LABEL,
  type Severity,
} from '@checkcar/domain';
import type { KnowledgeItem } from '@checkcar/api-client';
import { Badge, Card, type Tone } from '../ui/display';

const SEVERITY_TONE: Record<Severity, Tone> = { low: 'neutral', medium: 'warning', high: 'danger' };
const fmt = (d: string | null) => (d ? new Date(d).toLocaleDateString('fr-FR') : '—');

export function SeverityBadge({ s }: { s: Severity }) {
  return <Badge tone={SEVERITY_TONE[s]}>{SEVERITY_LABEL[s]}</Badge>;
}

export function KnowledgeCard({
  k,
  href,
  showStatus,
}: {
  k: KnowledgeItem;
  href: string;
  showStatus?: boolean;
}) {
  return (
    <Link href={href} className="block rounded-lg focus-visible:outline-2">
      <Card className="lift h-full hover:border-primary/50">
        <div className="mb-2 flex flex-wrap gap-1.5">
          <SeverityBadge s={k.severity} />
          {showStatus && (
            <Badge tone={k.status === 'published' ? 'success' : 'neutral'}>
              {KNOWLEDGE_STATUS_LABEL[k.status]}
            </Badge>
          )}
          {showStatus && k.status === 'published' && needsRevalidation(k.verified_at) && (
            <Badge tone="warning">À revalider</Badge>
          )}
          {k.is_demo && <Badge tone="unknown">DEMO</Badge>}
          {k.ai_generated && <Badge tone="warning">Rédigée avec l’IA</Badge>}
        </div>
        <h3 className="font-semibold leading-snug">{k.title}</h3>
        <p className="mt-1 line-clamp-2 text-sm text-muted">{k.summary}</p>
        <p className="mt-3 text-xs text-muted">
          {k.knowledge_item_scopes.slice(0, 3).map(scopeLabel).join(' ; ')}
          {k.knowledge_item_scopes.length > 3 && ` (+${k.knowledge_item_scopes.length - 3})`}
        </p>
      </Card>
    </Link>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-2">
      <h2 className="font-semibold">{title}</h2>
      {children}
    </section>
  );
}

/** Contenu complet d'une fiche, avec sources et avertissement. */
export function KnowledgeBody({ k }: { k: KnowledgeItem }) {
  const text = (t: string) => (
    <p className="whitespace-pre-line text-sm leading-relaxed text-muted">{t}</p>
  );
  const list = (a: string[]) => (
    <ul className="list-inside list-disc space-y-1 text-sm text-muted">
      {a.map((x) => (
        <li key={x}>{x}</li>
      ))}
    </ul>
  );
  return (
    <div className="space-y-6">
      {k.ai_generated && (
        <p className="text-xs text-muted">
          Fiche rédigée avec l’aide de l’IA à partir des sources citées, puis relue avant
          publication.
        </p>
      )}
      <p className="flex gap-2 rounded-md border border-warning/40 bg-warning/10 p-3 text-sm">
        <ShieldAlert className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
        {k.knowledge_item_scopes?.length
          ? 'Point de vigilance documenté pour certaines versions : ce n’est pas un diagnostic du véhicule. En cas de doute, faites inspecter la voiture par un professionnel.'
          : 'Information générale, avec ses sources : ce n’est ni un conseil juridique personnalisé ni un diagnostic du véhicule.'}
      </p>
      {k.summary && <Section title="En résumé">{text(k.summary)}</Section>}
      {k.symptoms && <Section title="Symptômes possibles">{text(k.symptoms)}</Section>}
      {k.consequences && (
        <Section title="Conséquences potentielles">{text(k.consequences)}</Section>
      )}
      {k.context && <Section title="Contexte">{text(k.context)}</Section>}
      {k.questions.length > 0 && (
        <Section title="Questions à poser au vendeur">{list(k.questions)}</Section>
      )}
      {k.checks.length > 0 && <Section title="Vérifications conseillées">{list(k.checks)}</Section>}
      {k.preventive && <Section title="Entretien préventif">{text(k.preventive)}</Section>}
      <Section title="Véhicules concernés">{list(k.knowledge_item_scopes.map(scopeLabel))}</Section>
      <Section title="Sources">
        <ul className="space-y-2 text-sm">
          {k.knowledge_sources.map((s) => (
            <li key={s.id} className="flex flex-wrap items-center gap-2">
              <a
                href={s.url}
                target="_blank"
                rel="noopener noreferrer nofollow"
                className="inline-flex items-center gap-1 text-primary-light hover:underline"
              >
                {s.title || s.publisher} <ExternalLink className="size-3.5" aria-hidden />
              </a>
              <span className="text-xs text-muted">
                {s.publisher} · consultée le {fmt(s.checked_at)}
              </span>
              {s.qualified ? (
                <Badge tone="success">Source qualifiée</Badge>
              ) : (
                <Badge tone="unknown">Non qualifiée</Badge>
              )}
            </li>
          ))}
        </ul>
      </Section>
      <p className="text-xs text-muted">
        Vérifiée le {fmt(k.verified_at)} · publiée le {fmt(k.published_at)}
      </p>
    </div>
  );
}

/** Panneau « points de vigilance » sur la fiche d'un dossier véhicule. */
export function WatchPoints({
  items,
  engineKnown,
}: {
  items: (KnowledgeItem & { match: 'specific' | 'general' })[];
  engineKnown: boolean;
}) {
  return (
    <Card>
      <h2 className="mb-1 flex items-center gap-2 font-semibold">
        <BookOpen className="size-4 text-primary" aria-hidden /> Points de vigilance documentés
      </h2>
      {items.length === 0 ? (
        <p className="text-sm text-muted">
          Information insuffisante : aucune fiche publiée ne couvre ce véhicule pour l’instant. Cela
          ne signifie pas qu’il est fiable.
          {!engineKnown && ' Renseignez la motorisation pour des résultats plus précis.'}
        </p>
      ) : (
        <ul className="mt-3 space-y-3">
          {items.map((k) => (
            <li key={k.id} className="rounded-md border border-border p-3">
              <div className="mb-1 flex flex-wrap items-center gap-1.5">
                <SeverityBadge s={k.severity} />
                {k.match === 'general' && (
                  <Badge tone="unknown">Variante exacte non confirmée</Badge>
                )}
              </div>
              <Link
                href={`/knowledge/${k.id}`}
                className="font-medium text-primary-light hover:underline"
              >
                {k.title}
              </Link>
              {k.questions[0] && (
                <p className="mt-1 text-sm text-muted">À demander : {k.questions[0]}</p>
              )}
            </li>
          ))}
        </ul>
      )}
      <p className="mt-3 text-xs text-muted">
        Issus de fiches relues et sourcées. Ce ne sont pas des défauts constatés sur cette voiture.
      </p>
    </Card>
  );
}
