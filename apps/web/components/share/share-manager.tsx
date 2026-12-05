'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Copy, Link2, Share2 } from 'lucide-react';
import { createShareLink, revokeShareLink, type ShareLink } from '@checkcar/api-client';
import {
  errorMessage,
  SHARE_DURATIONS,
  SHARE_SECTION_LABEL,
  SHARE_SECTIONS,
  type ShareSection,
} from '@checkcar/domain';
import { getBrowserSupabase } from '@/lib/supabase/client';
import { Button } from '../ui/button';
import { Badge, Card } from '../ui/display';
import { Input } from '../ui/form';
import { useToast } from '../ui/toast';

const linkState = (l: ShareLink) =>
  l.revoked_at ? 'Désactivé' : new Date(l.expires_at) < new Date() ? 'Expiré' : 'Actif';

export function ShareManager({ caseId, links }: { caseId: string; links: ShareLink[] }) {
  const router = useRouter();
  const toast = useToast();
  const [sections, setSections] = useState<ShareSection[]>(['vehicle', 'analysis']);
  const [days, setDays] = useState<number>(7);
  const [label, setLabel] = useState('');
  const [busy, setBusy] = useState(false);
  const [url, setUrl] = useState<string | null>(null);

  async function create() {
    const sb = getBrowserSupabase();
    if (!sb || !sections.length) return;
    setBusy(true);
    try {
      const l = await createShareLink(sb, caseId, sections, days, label);
      setUrl(`${location.origin}/s/${l.token}`);
      setLabel('');
      router.refresh();
    } catch (e) {
      toast(errorMessage(e), 'danger');
    } finally {
      setBusy(false);
    }
  }

  async function copy() {
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      toast('Lien copié', 'success');
    } catch {
      toast('Copie impossible : sélectionnez le lien manuellement.', 'warning');
    }
  }

  async function revoke(id: string) {
    const sb = getBrowserSupabase();
    if (!sb || !confirm('Désactiver ce lien ? Le destinataire ne pourra plus l’ouvrir.')) return;
    try {
      await revokeShareLink(sb, id);
      router.refresh();
    } catch (e) {
      toast(errorMessage(e), 'danger');
    }
  }

  return (
    <Card className="space-y-4">
      <div>
        <h2 className="flex items-center gap-2 text-lg font-semibold">
          <Share2 className="size-5" aria-hidden /> Partager le rapport
        </h2>
        <p className="text-sm text-muted">
          Lien privé, expirant et désactivable. Ne sont jamais partagés : vos notes, le lien de
          l’annonce, les fichiers, les noms et coordonnées.
        </p>
      </div>
      <fieldset className="space-y-2">
        <legend className="mb-1 text-sm font-medium">Ce que le destinataire verra</legend>
        {SHARE_SECTIONS.map((s) => (
          <label key={s} className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={sections.includes(s)}
              onChange={(e) =>
                setSections((all) => (e.target.checked ? [...all, s] : all.filter((x) => x !== s)))
              }
              className="size-4 accent-[var(--color-action)]"
            />
            {SHARE_SECTION_LABEL[s]}
          </label>
        ))}
      </fieldset>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="space-y-1 text-sm">
          <span className="font-medium">Durée de validité</span>
          <select
            value={days}
            onChange={(e) => setDays(Number(e.target.value))}
            className="h-10 w-full rounded-md border border-border bg-bg px-3"
          >
            {SHARE_DURATIONS.map((d) => (
              <option key={d} value={d}>
                {d === 1 ? '24 heures' : `${d} jours`}
              </option>
            ))}
          </select>
        </label>
        <Input
          label="Pour qui ? (facultatif, visible par vous)"
          maxLength={80}
          value={label}
          onChange={(e) => setLabel(e.target.value)}
        />
      </div>
      <Button variant="dark" onClick={create} loading={busy} disabled={!sections.length}>
        <Link2 className="size-4" aria-hidden /> Créer le lien
      </Button>
      {url && (
        <div className="space-y-2 rounded-md border border-success/50 p-3">
          <p className="text-sm">Lien créé. Copiez-le maintenant : il ne sera plus affiché.</p>
          <div className="flex gap-2">
            <input
              readOnly
              value={url}
              onFocus={(e) => e.target.select()}
              aria-label="Lien de partage"
              className="h-10 min-w-0 flex-1 rounded-md border border-border bg-bg px-3 text-sm"
            />
            <Button variant="secondary" onClick={copy} aria-label="Copier le lien">
              <Copy className="size-4" aria-hidden />
            </Button>
          </div>
        </div>
      )}
      {links.length > 0 && (
        <ul className="divide-y divide-border text-sm">
          {links.map((l) => {
            const st = linkState(l);
            return (
              <li key={l.id} className="flex flex-wrap items-center gap-2 py-2">
                <Badge tone={st === 'Actif' ? 'success' : 'neutral'}>{st}</Badge>
                <span className="flex-1">
                  {l.label ?? 'Lien'} · {l.sections.length} section(s) · expire le{' '}
                  {new Date(l.expires_at).toLocaleDateString('fr-FR')} · {l.view_count}{' '}
                  consultation(s)
                </span>
                {st === 'Actif' && (
                  <Button variant="tertiary" size="sm" onClick={() => revoke(l.id)}>
                    Désactiver
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
