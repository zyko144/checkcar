'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { ClipboardPaste, Info, Link2, PenLine } from 'lucide-react';
import { saveCase, type SaveCaseInput } from '@checkcar/api-client';
import {
  caseCompleteness,
  errorMessage,
  normalizeListingUrl,
  parseListingText,
  pickListingAdapter,
  type ListingAdapter,
} from '@checkcar/domain';
import { caseActiveSchema, caseDraftSchema, fieldErrors } from '@checkcar/schemas';
import { getBrowserSupabase } from '@/lib/supabase/client';
import { cn } from '@/lib/cn';
import { Button } from '../ui/button';
import { Card } from '../ui/display';
import { Select } from '../ui/form';
import { useToast } from '../ui/toast';
import { CaseFields, type FormValues } from './case-fields';
import { CompletenessMeter } from './bits';

type Source = 'url' | 'manual' | 'text';
const DRAFT_KEY = 'cc_analyze_draft';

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
  const toast = useToast();
  const [source, setSource] = useState<Source>('url');
  const [url, setUrl] = useState('');
  const [urlInfo, setUrlInfo] = useState<{ domain: string; integrated: boolean } | null>(null);
  const [text, setText] = useState('');
  const [values, setValues] = useState<FormValues>({});
  const [detected, setDetected] = useState<Set<string>>(new Set());
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [owner, setOwner] = useState(defaultOrg ?? '');
  const [adapter, setAdapter] = useState('manual-entry');
  const [saving, setSaving] = useState<'draft' | 'active' | null>(null);

  // Brouillon local : la saisie survit à un rechargement ou à une erreur réseau
  useEffect(() => {
    try {
      const d = JSON.parse(localStorage.getItem(DRAFT_KEY) ?? 'null');
      // lecture après montage pour éviter un écart d'hydratation serveur/client
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (d?.values) setValues(d.values);
    } catch {}
  }, []);
  useEffect(() => {
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify({ values }));
    } catch {}
  }, [values]);

  const set = (name: string, v: string) => {
    setValues((s) => ({ ...s, [name]: v }));
    setDetected((d) => {
      const n = new Set(d);
      n.delete(name);
      return n;
    });
  };

  function useUrl() {
    const n = normalizeListingUrl(url);
    if (!n) return setErrors({ url: 'Lien invalide' });
    setErrors({});
    const a = pickListingAdapter(n.domain, adapters);
    setAdapter(a.key);
    setUrlInfo({ domain: n.domain, integrated: a.kind === 'authorized-provider' });
    setValues((s) => ({ ...s, source_url: n.url }));
  }

  function useText() {
    const found = parseListingText(text);
    const keys = Object.keys(found);
    setAdapter('user-supplied-data');
    setValues((s) => ({
      ...s,
      ...Object.fromEntries(Object.entries(found).map(([k, v]) => [k, String(v)])),
    }));
    setDetected(new Set(keys));
    toast(
      keys.length
        ? `${keys.length} information(s) détectée(s) — vérifiez-les avant d’enregistrer.`
        : 'Aucune information détectée : complétez le formulaire.',
      'info',
    );
  }

  async function save(status: 'draft' | 'active') {
    const schema = status === 'active' ? caseActiveSchema : caseDraftSchema;
    const parsed = schema.safeParse(values);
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
    // Tout ce qui est dans le formulaire a été saisi ou confirmé par l'utilisateur (aucun fournisseur autorisé actif)
    const sources: SaveCaseInput['sources'] = {};
    if (vals.source_url) sources.source_url = { source_type: 'user_input', source_ref: adapter };
    setSaving(status);
    try {
      const id = await saveCase(sb, {
        organizationId: owner || null,
        values: { ...vals, status, listing_adapter: adapter },
        sources,
      });
      try {
        localStorage.removeItem(DRAFT_KEY);
      } catch {}
      toast(status === 'active' ? 'Dossier créé' : 'Brouillon enregistré', 'success');
      router.push(`/vehicles/${id}`);
    } catch (e) {
      toast(errorMessage(e), 'danger');
    } finally {
      setSaving(null);
    }
  }

  const comp = caseCompleteness(caseDraftSchema.safeParse(values).data ?? {});
  const tabs: { id: Source; label: string; icon: typeof Link2 }[] = [
    { id: 'url', label: 'Lien d’annonce', icon: Link2 },
    { id: 'manual', label: 'Saisie manuelle', icon: PenLine },
    { id: 'text', label: 'Coller le texte', icon: ClipboardPaste },
  ];

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
      <div className="space-y-6">
        <Card>
          <h2 className="mb-4 font-semibold">1. Ajouter le véhicule</h2>
          <div role="tablist" className="mb-4 grid grid-cols-3 gap-2">
            {tabs.map((t) => (
              <button
                key={t.id}
                role="tab"
                aria-selected={source === t.id}
                onClick={() => setSource(t.id)}
                className={cn(
                  'flex flex-col items-center gap-1 rounded-md border px-2 py-3 text-xs sm:flex-row sm:justify-center sm:text-sm',
                  source === t.id
                    ? 'border-primary bg-primary/10 text-text'
                    : 'border-border text-muted hover:text-text',
                )}
              >
                <t.icon className="size-4" aria-hidden /> {t.label}
              </button>
            ))}
          </div>
          {source === 'url' && (
            <div className="space-y-3">
              <div className="flex gap-2">
                <input
                  aria-label="Lien de l’annonce"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  placeholder="https://www.exemple.fr/annonce/…"
                  className="h-10 flex-1 rounded-md border border-border bg-bg-elevated px-3 text-sm focus:border-primary focus:outline-none"
                />
                <Button onClick={useUrl}>Utiliser ce lien</Button>
              </div>
              {errors.url && <p className="text-sm text-danger">{errors.url}</p>}
              {urlInfo && (
                <p className="flex gap-2 rounded-md border border-border bg-bg-elevated p-3 text-sm text-muted">
                  <Info className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
                  {urlInfo.integrated
                    ? `Source ${urlInfo.domain} : fournisseur autorisé.`
                    : `Source ${urlInfo.domain} : non intégrée. CheckCar conserve le lien sans lire l’annonce — recopiez les informations ci-dessous.`}
                </p>
              )}
            </div>
          )}
          {source === 'manual' && (
            <p className="text-sm text-muted">
              Renseignez directement les informations dont vous disposez. Tout reste modifiable.
            </p>
          )}
          {source === 'text' && (
            <div className="space-y-3">
              <textarea
                aria-label="Texte de l’annonce"
                value={text}
                onChange={(e) => setText(e.target.value)}
                rows={5}
                maxLength={20000}
                placeholder="Collez ici le texte de l’annonce (titre, description…)"
                className="w-full rounded-md border border-border bg-bg-elevated px-3 py-2 text-sm focus:border-primary focus:outline-none"
              />
              <Button variant="secondary" onClick={useText} disabled={!text.trim()}>
                Détecter les informations
              </Button>
              <p className="text-xs text-muted">
                Détection simple (prix, kilométrage, année, carburant, boîte…) : chaque valeur doit
                être vérifiée.
              </p>
            </div>
          )}
        </Card>

        <Card>
          <h2 className="mb-1 font-semibold">2. Confirmer les informations</h2>
          <p className="mb-6 text-sm text-muted">
            Laissez vide ce que vous ne savez pas : le champ restera « à confirmer », rien n’est
            deviné.
          </p>
          <CaseFields values={values} onChange={set} errors={errors} highlight={detected} />
        </Card>
      </div>

      <aside className="space-y-4 lg:sticky lg:top-20 lg:self-start">
        <Card>
          <CompletenessMeter c={comp} />
        </Card>
        {orgs.length > 0 && (
          <Card>
            <Select
              label="Dossier"
              value={owner}
              onChange={(e) => setOwner(e.target.value)}
              options={[
                { value: '', label: 'Personnel' },
                ...orgs.map((o) => ({ value: o.id, label: `Organisation · ${o.name}` })),
              ]}
            />
          </Card>
        )}
        <Card className="space-y-2">
          <Button
            className="w-full"
            loading={saving === 'active'}
            disabled={!!saving}
            onClick={() => save('active')}
          >
            Créer le dossier
          </Button>
          <Button
            className="w-full"
            variant="secondary"
            loading={saving === 'draft'}
            disabled={!!saving}
            onClick={() => save('draft')}
          >
            Enregistrer en brouillon
          </Button>
          <p className="pt-1 text-xs text-muted">
            Photos et documents s’ajoutent ensuite depuis la fiche du dossier.
          </p>
        </Card>
      </aside>
    </div>
  );
}
