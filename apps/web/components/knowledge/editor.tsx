'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { saveKnowledge, setKnowledgeStatus, type KnowledgeItem } from '@checkcar/api-client';
import {
  errorMessage,
  KNOWLEDGE_STATUS_LABEL,
  KNOWLEDGE_TRANSITIONS,
  SEVERITY_LABEL,
} from '@checkcar/domain';
import { fieldErrors, knowledgeItemSchema } from '@checkcar/schemas';
import { getBrowserSupabase } from '@/lib/supabase/client';
import { Button } from '../ui/button';
import { Badge, Card } from '../ui/display';
import { Checkbox, Input, Select } from '../ui/form';
import { useToast } from '../ui/toast';

type Row = Record<string, string | boolean>;
const today = () => new Date().toISOString().slice(0, 10);
const emptyScope = (): Row => ({
  make: '',
  model: '',
  generation: '',
  engine: '',
  engine_code: '',
  year_from: '',
  year_to: '',
});
const emptySource = (): Row => ({
  url: '',
  publisher: '',
  title: '',
  checked_at: today(),
  qualified: false,
});

function Area({
  label,
  value,
  onChange,
  rows = 3,
  hint,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  rows?: number;
  hint?: string;
}) {
  return (
    <label className="block space-y-1.5">
      <span className="text-sm font-medium">{label}</span>
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        rows={rows}
        className="w-full rounded-md border border-border bg-bg-elevated px-3 py-2 text-sm focus:border-primary focus:outline-none"
      />
      {hint && <span className="text-xs text-muted">{hint}</span>}
    </label>
  );
}

/** Éditeur de fiche + workflow. Les droits affichés reflètent les rôles ; la base applique les règles (relecture, sources). */
export function KnowledgeEditor({
  item,
  roles,
  me,
}: {
  item: KnowledgeItem | null;
  roles: string[];
  me: string;
}) {
  const router = useRouter();
  const toast = useToast();
  const isEditor = roles.includes('editor') || roles.includes('admin');
  const isReviewer = roles.includes('reviewer') || roles.includes('admin');
  const locked = !!item && !['draft', 'in_review'].includes(item.status);
  const [f, setF] = useState({
    title: item?.title ?? '',
    summary: item?.summary ?? '',
    symptoms: item?.symptoms ?? '',
    consequences: item?.consequences ?? '',
    context: item?.context ?? '',
    preventive: item?.preventive ?? '',
    questions: item?.questions.join('\n') ?? '',
    checks: item?.checks.join('\n') ?? '',
    severity: item?.severity ?? 'medium',
    verified_at: item?.verified_at ?? '',
    ai_generated: item?.ai_generated ?? false,
  });
  const [scopes, setScopes] = useState<Row[]>(() =>
    item?.knowledge_item_scopes.length
      ? item.knowledge_item_scopes.map((s) =>
          Object.fromEntries(
            Object.entries(emptyScope()).map(([k]) => [
              k,
              String((s as Record<string, unknown>)[k] ?? ''),
            ]),
          ),
        )
      : [emptyScope()],
  );
  const [sources, setSources] = useState<Row[]>(() =>
    item?.knowledge_sources.length
      ? item.knowledge_sources.map((s) => ({
          url: s.url,
          publisher: s.publisher,
          title: s.title ?? '',
          checked_at: s.checked_at,
          qualified: s.qualified,
        }))
      : [emptySource()],
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const set = (k: keyof typeof f) => (v: string | boolean) => setF((s) => ({ ...s, [k]: v }));
  const disabled = locked || !isEditor;

  async function save() {
    const parsed = knowledgeItemSchema.safeParse({
      ...f,
      scopes,
      sources: sources.filter((s) => s.url || s.publisher),
    });
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error));
      return toast('Certains champs sont à corriger.', 'danger');
    }
    setErrors({});
    const sb = getBrowserSupabase();
    if (!sb) return;
    const { scopes: sc, sources: so, ...it } = parsed.data;
    setBusy(true);
    try {
      const id = await saveKnowledge(sb, item?.id ?? null, it, sc, so);
      toast('Fiche enregistrée', 'success');
      if (!item) router.replace(`/admin/knowledge/${id}`);
      router.refresh();
    } catch (e) {
      toast(errorMessage(e), 'danger');
    } finally {
      setBusy(false);
    }
  }

  async function transition(to: KnowledgeItem['status']) {
    const sb = getBrowserSupabase();
    if (!sb || !item) return;
    setBusy(true);
    try {
      await setKnowledgeStatus(sb, item.id, to, note || undefined);
      setNote('');
      toast(`Fiche : ${KNOWLEDGE_STATUS_LABEL[to].toLowerCase()}`, 'success');
      router.refresh();
    } catch (e) {
      toast(errorMessage(e), 'danger');
    } finally {
      setBusy(false);
    }
  }

  const actions = item
    ? KNOWLEDGE_TRANSITIONS[item.status].filter((t) =>
        t.role === 'editor' ? isEditor : isReviewer,
      )
    : [];
  const selfReview = !!item && item.author_id === me && !roles.includes('admin');

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
      <div className="space-y-6">
        {locked && (
          <p className="rounded-md border border-border bg-bg-elevated p-3 text-sm">
            Fiche {KNOWLEDGE_STATUS_LABEL[item!.status].toLowerCase()} : dépubliez-la (ou
            rouvrez-la) pour la modifier.
          </p>
        )}
        <Card>
          <fieldset disabled={disabled} className="space-y-4">
            <Input
              label="Titre"
              value={f.title}
              onChange={(e) => set('title')(e.target.value)}
              error={errors.title}
              placeholder="Ex. Moteur X : point de vigilance sur…"
            />
            <Select
              label="Gravité indicative"
              value={f.severity}
              onChange={(e) => set('severity')(e.target.value)}
              options={(['low', 'medium', 'high'] as const).map((s) => ({
                value: s,
                label: SEVERITY_LABEL[s],
              }))}
            />
            <Area label="Résumé" value={f.summary} onChange={set('summary')} />
            <Area label="Symptômes possibles" value={f.symptoms} onChange={set('symptoms')} />
            <Area
              label="Conséquences potentielles"
              value={f.consequences}
              onChange={set('consequences')}
            />
            <Area
              label="Contexte (fréquence si connue et sourcée)"
              value={f.context}
              onChange={set('context')}
            />
            <Area
              label="Questions à poser au vendeur"
              value={f.questions}
              onChange={set('questions')}
              hint="Une question par ligne"
            />
            <Area
              label="Vérifications conseillées"
              value={f.checks}
              onChange={set('checks')}
              hint="Une vérification par ligne"
            />
            <Area
              label="Entretien préventif documenté"
              value={f.preventive}
              onChange={set('preventive')}
            />
            <Checkbox
              label="Contenu rédigé avec l’aide d’une IA (reste en brouillon jusqu’à relecture humaine)"
              checked={!!f.ai_generated}
              onChange={(e) => set('ai_generated')(e.target.checked)}
            />
          </fieldset>
        </Card>

        <Card>
          <h2 className="mb-1 font-semibold">Véhicules concernés</h2>
          <p className="mb-4 text-sm text-muted">
            Champ vide = toutes les variantes. Renseignez la motorisation ou son code pour une
            correspondance précise.
          </p>
          {errors.scopes && <p className="mb-2 text-sm text-danger">{errors.scopes}</p>}
          <fieldset disabled={disabled} className="space-y-3">
            {scopes.map((s, i) => (
              <div
                key={i}
                className="grid grid-cols-2 gap-2 rounded-md border border-border p-3 sm:grid-cols-4"
              >
                {(
                  [
                    'make',
                    'model',
                    'generation',
                    'engine',
                    'engine_code',
                    'year_from',
                    'year_to',
                  ] as const
                ).map((k) => (
                  <input
                    key={k}
                    aria-label={k}
                    placeholder={
                      {
                        make: 'Marque *',
                        model: 'Modèle',
                        generation: 'Génération',
                        engine: 'Motorisation',
                        engine_code: 'Code moteur',
                        year_from: 'Année début',
                        year_to: 'Année fin',
                      }[k]
                    }
                    value={String(s[k] ?? '')}
                    onChange={(e) =>
                      setScopes((l) =>
                        l.map((x, j) => (j === i ? { ...x, [k]: e.target.value } : x)),
                      )
                    }
                    className="h-9 rounded-md border border-border bg-bg-elevated px-2 text-sm focus:border-primary focus:outline-none"
                  />
                ))}
                <button
                  onClick={() => setScopes((l) => l.filter((_, j) => j !== i))}
                  aria-label="Retirer la portée"
                  className="justify-self-end text-muted hover:text-danger"
                >
                  <Trash2 className="size-4" />
                </button>
              </div>
            ))}
            <Button
              variant="tertiary"
              size="sm"
              onClick={() => setScopes((l) => [...l, emptyScope()])}
            >
              <Plus className="size-4" aria-hidden /> Ajouter une portée
            </Button>
          </fieldset>
        </Card>

        <Card>
          <h2 className="mb-1 font-semibold">Sources</h2>
          <p className="mb-4 text-sm text-muted">
            Au moins une source qualifiée (constructeur, rappel officiel, presse spécialisée
            reconnue…) est obligatoire pour publier.
          </p>
          <fieldset disabled={disabled} className="space-y-3">
            {sources.map((s, i) => (
              <div
                key={i}
                className="grid gap-2 rounded-md border border-border p-3 sm:grid-cols-2"
              >
                {(['url', 'publisher', 'title', 'checked_at'] as const).map((k) => (
                  <input
                    key={k}
                    type={k === 'checked_at' ? 'date' : 'text'}
                    aria-label={k}
                    placeholder={
                      {
                        url: 'https://… *',
                        publisher: 'Éditeur *',
                        title: 'Titre',
                        checked_at: '',
                      }[k]
                    }
                    value={String(s[k] ?? '')}
                    onChange={(e) =>
                      setSources((l) =>
                        l.map((x, j) => (j === i ? { ...x, [k]: e.target.value } : x)),
                      )
                    }
                    className="h-9 rounded-md border border-border bg-bg-elevated px-2 text-sm focus:border-primary focus:outline-none"
                  />
                ))}
                <div className="flex items-center justify-between sm:col-span-2">
                  <Checkbox
                    label="Source qualifiée (vérifiée par l’éditeur)"
                    checked={!!s.qualified}
                    onChange={(e) =>
                      setSources((l) =>
                        l.map((x, j) => (j === i ? { ...x, qualified: e.target.checked } : x)),
                      )
                    }
                  />
                  <button
                    onClick={() => setSources((l) => l.filter((_, j) => j !== i))}
                    aria-label="Retirer la source"
                    className="text-muted hover:text-danger"
                  >
                    <Trash2 className="size-4" />
                  </button>
                </div>
              </div>
            ))}
            {Object.entries(errors)
              .filter(([k]) => k.startsWith('sources'))
              .slice(0, 1)
              .map(([k, m]) => (
                <p key={k} className="text-sm text-danger">
                  {m}
                </p>
              ))}
            <Button
              variant="tertiary"
              size="sm"
              onClick={() => setSources((l) => [...l, emptySource()])}
            >
              <Plus className="size-4" aria-hidden /> Ajouter une source
            </Button>
          </fieldset>
        </Card>
      </div>

      <aside className="space-y-4 lg:sticky lg:top-20 lg:self-start">
        <Card className="space-y-4">
          {item && (
            <div className="flex flex-wrap gap-1.5">
              <Badge tone={item.status === 'published' ? 'success' : 'neutral'}>
                {KNOWLEDGE_STATUS_LABEL[item.status]}
              </Badge>
              {item.reviewer_id && <Badge tone="info">Relue</Badge>}
            </div>
          )}
          <Input
            label="Date de vérification"
            type="date"
            value={f.verified_at}
            disabled={disabled}
            onChange={(e) => set('verified_at')(e.target.value)}
            error={errors.verified_at}
            hint="Obligatoire pour publier"
          />
          {!disabled && (
            <Button className="w-full" loading={busy} onClick={save}>
              Enregistrer
            </Button>
          )}
          {actions.length > 0 && (
            <div className="space-y-2 border-t border-border pt-4">
              <Input
                label="Note (facultatif)"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Motif, remarque de relecture…"
              />
              {actions.map((a) => (
                <Button
                  key={a.to}
                  variant={a.to === 'published' ? 'primary' : 'secondary'}
                  className="w-full"
                  disabled={busy || (a.to === 'published' && selfReview)}
                  onClick={() => transition(a.to)}
                >
                  {a.label}
                </Button>
              ))}
              {selfReview && item?.status === 'in_review' && (
                <p className="text-xs text-muted">
                  Vous êtes l’auteur : la publication doit être faite par un autre relecteur.
                </p>
              )}
            </div>
          )}
        </Card>
      </aside>
    </div>
  );
}
