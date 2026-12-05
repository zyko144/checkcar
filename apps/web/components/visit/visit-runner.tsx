'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AlertTriangle, Camera, Check, HelpCircle, X } from 'lucide-react';
import {
  setVisitCompleted,
  setVisitItem,
  startVisit,
  uploadVisitPhoto,
  type Visit,
  type VisitItem,
} from '@checkcar/api-client';
import {
  buildVisitItems,
  errorMessage,
  needsProfessionalAdvice,
  visitProgress,
  visitSteps,
  VISIT_STATUS_LABEL,
  type VisitItemStatus,
} from '@checkcar/domain';
import { getBrowserSupabase } from '@/lib/supabase/client';
import { sanitizeImage } from '@/lib/images';
import { cn } from '@/lib/cn';
import { Button } from '../ui/button';
import { Badge, Card } from '../ui/display';
import { useToast } from '../ui/toast';

const CHOICES: { s: VisitItemStatus; icon: typeof Check; cls: string }[] = [
  { s: 'checked_ok', icon: Check, cls: 'border-success text-success' },
  { s: 'issue_found', icon: X, cls: 'border-danger text-danger' },
  { s: 'not_verifiable', icon: HelpCircle, cls: 'border-warning text-warning' },
];

export function VisitRunner({
  caseId,
  visit,
  photoUrls,
  knowledge,
  canWrite,
}: {
  caseId: string;
  visit: Visit | null;
  photoUrls: Record<string, string>;
  knowledge: { id: string; checks: string[] }[];
  canWrite: boolean;
}) {
  const router = useRouter();
  const toast = useToast();
  const [items, setItems] = useState<VisitItem[]>(visit?.visit_items ?? []);
  const [busy, setBusy] = useState<string | null>(null);
  const steps = useMemo(() => visitSteps(items), [items]);
  const [step, setStep] = useState(
    () =>
      steps.find((s) => items.some((i) => i.step === s && i.status === 'not_checked')) ?? steps[0],
  );
  const done = !!visit?.completed_at;
  const p = visitProgress(items);
  const sb = getBrowserSupabase();

  async function start() {
    if (!sb) return;
    setBusy('start');
    try {
      await startVisit(sb, caseId, buildVisitItems(knowledge));
      router.refresh();
    } catch (e) {
      toast(errorMessage(e), 'danger');
      setBusy(null);
    }
  }

  async function save(
    item: VisitItem,
    patch: Partial<Pick<VisitItem, 'status' | 'note' | 'photo_path'>>,
  ) {
    if (!sb) return;
    const next = { ...item, ...patch };
    setItems((all) => all.map((i) => (i.id === item.id ? next : i))); // sauvegarde automatique, affichage immédiat
    try {
      if (!navigator.onLine) throw Object.assign(new Error('offline'), { code: 'offline' });
      await setVisitItem(sb, item.id, next.status, next.note, next.photo_path);
    } catch (e) {
      setItems((all) => all.map((i) => (i.id === item.id ? item : i)));
      toast(errorMessage(e), 'danger');
    }
  }

  async function addPhoto(item: VisitItem, f: File | undefined) {
    if (!sb || !f) return;
    setBusy(item.id);
    try {
      await save(item, {
        photo_path: await uploadVisitPhoto(sb, caseId, await sanitizeImage(f, 1600)),
      });
      router.refresh();
    } catch (e) {
      toast(errorMessage(e), 'danger');
    } finally {
      setBusy(null);
    }
  }

  async function finish(completed: boolean) {
    if (!sb || !visit) return;
    setBusy('finish');
    try {
      await setVisitCompleted(sb, visit.id, completed);
      router.refresh();
    } catch (e) {
      toast(errorMessage(e), 'danger');
    } finally {
      setBusy(null);
    }
  }

  if (!visit)
    return (
      <Card className="space-y-3">
        <h2 className="text-lg font-semibold">Visite du véhicule</h2>
        <p className="text-sm text-muted">
          Une checklist courte, étape par étape : documents, extérieur, intérieur, moteur, essai
          routier, plus les points de vigilance documentés pour ce modèle. Ce n’est pas un contrôle
          technique réglementaire.
        </p>
        {canWrite ? (
          <Button variant="dark" size="lg" onClick={start} loading={busy === 'start'}>
            Commencer la visite
          </Button>
        ) : (
          <p className="text-sm text-muted">Aucune visite enregistrée.</p>
        )}
      </Card>
    );

  const editable = canWrite && !done;
  return (
    <Card className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Visite {done ? 'terminée' : 'en cours'}</h2>
          <p className="text-sm text-muted">
            Commencée le {new Date(visit.started_at).toLocaleDateString('fr-FR')} · {p.done}/
            {p.total} points · {p.issues} problème(s)
          </p>
        </div>
        {canWrite && (
          <Button
            variant={done ? 'secondary' : 'primary'}
            onClick={() => finish(!done)}
            loading={busy === 'finish'}
          >
            {done ? 'Rouvrir la visite' : 'Terminer la visite'}
          </Button>
        )}
      </div>
      <div
        className="h-2 overflow-hidden rounded-full bg-bg-elevated"
        role="progressbar"
        aria-valuenow={p.percent}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="Progression de la visite"
      >
        <div className="h-full bg-action transition-all" style={{ width: `${p.percent}%` }} />
      </div>
      {needsProfessionalAdvice(items) && (
        <p className="flex gap-2 rounded-md border border-danger/50 p-3 text-sm text-danger">
          <AlertTriangle className="size-4 shrink-0" aria-hidden /> Problème sur un point important
          : faites examiner le véhicule par un professionnel avant de vous engager.
        </p>
      )}
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Étapes">
        {steps.map((s) => {
          const left = items.filter((i) => i.step === s && i.status === 'not_checked').length;
          return (
            <button
              key={s}
              role="tab"
              aria-selected={s === step}
              onClick={() => setStep(s)}
              className={cn(
                'rounded-full border px-3 py-1.5 text-sm',
                s === step
                  ? 'border-action bg-action text-on-action'
                  : 'border-border text-muted hover:text-text',
              )}
            >
              {s} {left ? `(${left})` : '✓'}
            </button>
          );
        })}
      </div>
      <ul className="space-y-3">
        {items
          .filter((i) => i.step === step)
          .map((i) => (
            <li key={i.id} className="space-y-2 rounded-md border border-border p-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <p className="font-medium">{i.label}</p>
                <Badge
                  tone={
                    i.status === 'checked_ok'
                      ? 'success'
                      : i.status === 'issue_found'
                        ? 'danger'
                        : i.status === 'not_verifiable'
                          ? 'warning'
                          : 'unknown'
                  }
                >
                  {VISIT_STATUS_LABEL[i.status]}
                </Badge>
              </div>
              {editable && (
                <div className="flex flex-wrap gap-2">
                  {CHOICES.map(({ s, icon: Icon, cls }) => (
                    <button
                      key={s}
                      onClick={() => save(i, { status: i.status === s ? 'not_checked' : s })}
                      aria-pressed={i.status === s}
                      className={cn(
                        'inline-flex min-h-11 items-center gap-1.5 rounded-md border px-3 text-sm',
                        i.status === s ? cls : 'border-border text-muted hover:text-text',
                      )}
                    >
                      <Icon className="size-4" aria-hidden /> {VISIT_STATUS_LABEL[s]}
                    </button>
                  ))}
                  <label className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-md border border-border px-3 text-sm text-muted hover:text-text">
                    <Camera className="size-4" aria-hidden /> {busy === i.id ? 'Envoi…' : 'Photo'}
                    <input
                      type="file"
                      accept="image/*"
                      capture="environment"
                      className="sr-only"
                      onChange={(e) => addPhoto(i, e.target.files?.[0])}
                    />
                  </label>
                </div>
              )}
              {editable ? (
                <textarea
                  defaultValue={i.note ?? ''}
                  maxLength={1000}
                  placeholder="Note (facultatif)"
                  aria-label={`Note : ${i.label}`}
                  onBlur={(e) =>
                    e.target.value.trim() !== (i.note ?? '') &&
                    save(i, { note: e.target.value.trim() || null })
                  }
                  className="w-full rounded-md border border-border bg-bg px-3 py-2 text-sm"
                  rows={2}
                />
              ) : (
                i.note && <p className="text-sm text-muted">{i.note}</p>
              )}
              {i.photo_path && photoUrls[i.photo_path] && (
                // eslint-disable-next-line @next/next/no-img-element -- URL signée temporaire
                <img
                  src={photoUrls[i.photo_path]}
                  alt={`Photo : ${i.label}`}
                  className="h-28 rounded-md object-cover"
                />
              )}
              {i.updated_at && (
                <p className="text-xs text-muted">
                  Observé le {new Date(i.updated_at).toLocaleString('fr-FR')}
                </p>
              )}
            </li>
          ))}
      </ul>
    </Card>
  );
}
