'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Check, ImagePlus, Info, Loader2, Sparkles, X } from 'lucide-react';
import {
  extractListingFromScreenshots,
  saveCase,
  uploadCasePhoto,
  type SaveCaseInput,
} from '@checkcar/api-client';
import {
  caseCompleteness,
  CASE_FIELD_LABEL,
  errorMessage,
  pickListingAdapter,
  smartPaste,
  type CaseField,
  type ListingAdapter,
} from '@checkcar/domain';
import { caseDraftSchema, fieldErrors } from '@checkcar/schemas';
import { getBrowserSupabase } from '@/lib/supabase/client';
import { sanitizeImage } from '@/lib/images';
import { Button } from '../ui/button';
import { Card } from '../ui/display';
import { Select } from '../ui/form';
import { useToast } from '../ui/toast';
import { CaseFields, type FormValues } from './case-fields';
import { CompletenessMeter } from './bits';

const DRAFT_KEY = 'cc_analyze_draft';
const MAX_SHOTS = 4;
type Shot = { blob: Blob; url: string };
type Origin = 'text' | 'screenshot';

/**
 * Ajout d'une annonce en un minimum de gestes : un seul champ (lien, texte ou partage d'app),
 * des captures lues par l'IA, un seul bouton. Tout ce qui est détecté reste à vérifier.
 */
export function AnalyzeWizard({
  adapters,
  orgs,
  defaultOrg,
}: {
  adapters: ListingAdapter[];
  orgs: { id: string; name: string }[];
  defaultOrg?: string;
}) {
  const router = useRouter();
  const params = useSearchParams();
  const toast = useToast();
  const fileInput = useRef<HTMLInputElement>(null);
  const [paste, setPaste] = useState('');
  const [site, setSite] = useState<string | null>(null);
  const [values, setValues] = useState<FormValues>({});
  const [origin, setOrigin] = useState<Record<string, Origin>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [owner, setOwner] = useState(defaultOrg ?? '');
  const [adapter, setAdapter] = useState('manual-entry');
  const [shots, setShots] = useState<Shot[]>([]);
  const [reading, setReading] = useState(false);
  const [readMsg, setReadMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  function apply(found: Record<string, unknown>, from: Origin) {
    const entries = Object.entries(found).filter(([, v]) => v !== null && v !== undefined);
    setValues((s) => ({ ...s, ...Object.fromEntries(entries.map(([k, v]) => [k, String(v)])) }));
    setOrigin((o) => ({ ...o, ...Object.fromEntries(entries.map(([k]) => [k, from])) }));
    return entries.length;
  }

  function onPaste(text: string) {
    setPaste(text);
    if (!text.trim()) return;
    const r = smartPaste(text);
    if (r.url && r.domain) {
      setSite(r.site);
      setAdapter(pickListingAdapter(r.domain, adapters).key);
      setValues((s) => ({ ...s, source_url: r.url! }));
    } else setAdapter('user-supplied-data');
    apply(r.values, 'text');
  }

  // Partage depuis une app (PWA share target) ou lien direct : /analyze?url=…&text=…&title=…
  useEffect(() => {
    const shared = [params.get('title'), params.get('text'), params.get('url')]
      .filter(Boolean)
      .join(' ');
    let draft: FormValues | null = null;
    try {
      draft = JSON.parse(localStorage.getItem(DRAFT_KEY) ?? 'null')?.values ?? null;
    } catch {}
    // lecture après montage (paramètres / stockage local) pour éviter un écart d'hydratation
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (shared) onPaste(shared);
    else if (draft) setValues(draft);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify({ values }));
    } catch {}
  }, [values]);

  async function onShots(list: FileList | null) {
    if (!list?.length) return;
    const picked = Array.from(list).slice(0, MAX_SHOTS - shots.length);
    setReading(true);
    setReadMsg(null);
    try {
      const clean = await Promise.all(picked.map((f) => sanitizeImage(f, 1600, 0.82)));
      const next = [...shots, ...clean.map((blob) => ({ blob, url: URL.createObjectURL(blob) }))];
      setShots(next);
      const form = new FormData();
      next.forEach((s, i) => form.append('images', s.blob, `capture-${i + 1}.jpg`));
      const r = await extractListingFromScreenshots('/api/v1/listing-extract', form);
      const n = apply(r.suggestions, 'screenshot');
      setReadMsg(
        n
          ? `${n} information(s) lue(s) sur vos captures — vérifiez-les ci-dessous.`
          : 'Aucune information lisible : complétez à la main.',
      );
    } catch (e) {
      setReadMsg(errorMessage(e));
    } finally {
      setReading(false);
      if (fileInput.current) fileInput.current.value = '';
    }
  }

  const set = (name: string, v: string) => {
    setValues((s) => ({ ...s, [name]: v }));
    setOrigin((o) => {
      const n = { ...o };
      delete n[name];
      return n;
    });
  };

  async function create() {
    const parsed = caseDraftSchema.safeParse(values);
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error));
      toast('Certains champs sont à corriger.', 'danger');
      return;
    }
    setErrors({});
    const sb = getBrowserSupabase();
    if (!sb) return toast(errorMessage({ code: 'not_configured' }), 'danger');
    const vals = Object.fromEntries(
      Object.entries(parsed.data).filter(([, v]) => v !== null && v !== undefined),
    );
    const comp = caseCompleteness(parsed.data);
    const status = comp.missingRequired.length ? 'draft' : 'active';
    // Provenance : valeurs lues sur les captures = document fourni ; le reste = saisie / texte collé par l'utilisateur
    const sources: SaveCaseInput['sources'] = {};
    for (const k of Object.keys(vals) as CaseField[]) {
      if (origin[k] === 'screenshot')
        sources[k] = { source_type: 'document', source_ref: 'capture-annonce' };
    }
    if (vals.source_url) sources.source_url = { source_type: 'user_input', source_ref: adapter };
    setSaving(true);
    try {
      const id = await saveCase(sb, {
        organizationId: owner || null,
        values: { ...vals, status, listing_adapter: adapter },
        sources,
      });
      await Promise.allSettled(
        shots.map((s) => uploadCasePhoto(sb, id, s.blob, 'image/jpeg', 'document')),
      );
      try {
        localStorage.removeItem(DRAFT_KEY);
      } catch {}
      toast(
        status === 'active'
          ? 'Dossier créé'
          : `Brouillon créé — à compléter : ${comp.missingRequired.map((f) => CASE_FIELD_LABEL[f].toLowerCase()).join(', ')}`,
        'success',
      );
      router.push(`/vehicles/${id}`);
    } catch (e) {
      toast(errorMessage(e), 'danger');
    } finally {
      setSaving(false);
    }
  }

  const comp = caseCompleteness(caseDraftSchema.safeParse(values).data ?? {}, shots.length);
  const highlighted = new Set(Object.keys(origin));

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
      <div className="space-y-6">
        <Card className="space-y-4">
          <label className="block space-y-2">
            <span className="font-semibold">Collez le lien ou le texte de l’annonce</span>
            <textarea
              value={paste}
              onChange={(e) => onPaste(e.target.value)}
              rows={3}
              maxLength={20000}
              autoFocus
              placeholder="https://www.leboncoin.fr/ad/voitures/… ou le texte de l’annonce"
              className="w-full rounded-md border border-border bg-bg-elevated px-3 py-2 text-sm focus:border-primary focus:outline-none"
            />
          </label>
          {site && (
            <p className="flex gap-2 text-sm text-muted">
              <Info className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
              Lien {site} enregistré. CheckCar ne lit pas le site : ajoutez des captures pour
              remplir les informations automatiquement.
            </p>
          )}

          <div>
            <input
              ref={fileInput}
              type="file"
              accept="image/*"
              multiple
              hidden
              onChange={(e) => onShots(e.target.files)}
            />
            <Button
              variant="secondary"
              onClick={() => fileInput.current?.click()}
              disabled={reading || shots.length >= MAX_SHOTS}
            >
              {reading ? (
                <Loader2 className="size-4 animate-spin" aria-hidden />
              ) : (
                <ImagePlus className="size-4" aria-hidden />
              )}
              {reading ? 'Lecture des captures…' : 'Ajouter des captures d’écran'}
            </Button>
            <p className="mt-1.5 text-xs text-muted">
              Jusqu’à 4 captures de l’annonce (photos, prix, caractéristiques). Elles seront jointes
              au dossier.
            </p>
          </div>
          {shots.length > 0 && (
            <ul className="flex gap-2">
              {shots.map((s, i) => (
                <li key={s.url} className="relative">
                  {/* eslint-disable-next-line @next/next/no-img-element -- aperçu local (blob) */}
                  <img
                    src={s.url}
                    alt={`Capture ${i + 1}`}
                    className="size-16 rounded-md border border-border object-cover"
                  />
                  <button
                    onClick={() => setShots((l) => l.filter((x) => x !== s))}
                    aria-label={`Retirer la capture ${i + 1}`}
                    className="absolute -right-1.5 -top-1.5 rounded-full bg-surface p-0.5 text-muted ring-1 ring-border hover:text-text"
                  >
                    <X className="size-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          )}
          {readMsg && (
            <p
              role="status"
              className="flex gap-2 rounded-md border border-border bg-bg-elevated p-3 text-sm"
            >
              <Sparkles className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
              {readMsg}
            </p>
          )}
        </Card>

        <Card>
          <h2 className="mb-1 font-semibold">Vérifiez les informations</h2>
          <p className="mb-6 text-sm text-muted">
            Les champs encadrés ont été détectés automatiquement. Laissez vide ce que vous ne savez
            pas : rien n’est deviné.
          </p>
          <CaseFields values={values} onChange={set} errors={errors} highlight={highlighted} />
        </Card>
      </div>

      <aside className="space-y-4 lg:sticky lg:top-20 lg:self-start">
        <Card className="space-y-4">
          <CompletenessMeter c={comp} />
          {orgs.length > 0 && (
            <Select
              label="Dossier"
              value={owner}
              onChange={(e) => setOwner(e.target.value)}
              options={[
                { value: '', label: 'Personnel' },
                ...orgs.map((o) => ({ value: o.id, label: `Organisation · ${o.name}` })),
              ]}
            />
          )}
          <Button className="w-full" size="lg" loading={saving} onClick={create}>
            <Check className="size-4" aria-hidden /> Créer le dossier
          </Button>
          <p className="text-xs text-muted">
            {comp.missingRequired.length
              ? `Il manque : ${comp.missingRequired.map((f) => CASE_FIELD_LABEL[f].toLowerCase()).join(', ')}. Le dossier sera enregistré en brouillon.`
              : 'Toutes les informations essentielles sont renseignées.'}
          </p>
        </Card>
      </aside>
    </div>
  );
}
