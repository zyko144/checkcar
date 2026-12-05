'use client';

import { useEffect, useState } from 'react';
import { AlertTriangle, Eye, Sparkles } from 'lucide-react';
import { CONFIDENCE_LABEL, DAMAGE_TYPE_LABEL, type PhotoInspection } from '@checkcar/schemas';
import { errorMessage } from '@checkcar/domain';
import { Button } from '../ui/button';
import { Badge, Card } from '../ui/display';

type Result = { inspection: PhotoInspection; photo_ids: string[] };

/** Inspection visuelle des photos par l'IA : indices à vérifier, jamais un diagnostic. */
export function PhotoInspectionPanel({
  caseId,
  photos,
  urls,
}: {
  caseId: string;
  photos: { id: string; storage_path: string }[];
  urls: Record<string, string>;
}) {
  const key = `cc-declared-${caseId}`;
  const [declared, setDeclared] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [res, setRes] = useState<Result | null>(null);
  useEffect(() => {
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- reprise d'une saisie locale au montage
      setDeclared(localStorage.getItem(key) ?? '');
    } catch {}
  }, [key]);

  async function run() {
    setBusy(true);
    setError(null);
    try {
      localStorage.setItem(key, declared);
    } catch {}
    try {
      const r = await fetch(`/api/v1/cases/${caseId}/inspect-photos`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ declared }),
      });
      const body = (await r.json().catch(() => ({}))) as Result & { error?: string };
      if (!r.ok) throw Object.assign(new Error(body.error), { code: body.error ?? 'ai_failed' });
      setRes(body);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  const thumb = (n: number) => {
    const id = res?.photo_ids[n - 1];
    const p = photos.find((x) => x.id === id);
    return p && urls[p.storage_path];
  };
  const i = res?.inspection;

  return (
    <Card className="space-y-4">
      <div>
        <h3 className="flex items-center gap-2 text-lg font-semibold">
          <Eye className="size-5 text-primary-light" aria-hidden /> Inspection visuelle des photos
          <Badge tone="warning">
            <Sparkles className="size-3" aria-hidden /> Déduction IA
          </Badge>
        </h3>
        <p className="text-sm text-muted">
          L’IA regarde les photos du dossier ({photos.length}) et signale les indices visibles :
          rayures, chocs, corrosion, voyants… Enregistrez les photos de l’annonce Leboncoin dans le
          dossier pour qu’elle les examine.
        </p>
      </div>
      <label className="block space-y-1 text-sm">
        <span className="font-medium">Équipements annoncés (facultatif)</span>
        <textarea
          value={declared}
          onChange={(e) => setDeclared(e.target.value)}
          maxLength={2000}
          rows={3}
          placeholder="Collez la liste d’options de l’annonce : GPS, caméra de recul, toit ouvrant…"
          className="w-full rounded-md border border-border bg-bg-elevated px-3 py-2"
        />
        <span className="text-xs text-muted">
          Pour repérer les options annoncées non visibles, et celles visibles mais non annoncées.
        </span>
      </label>
      <Button variant="dark" onClick={run} loading={busy} disabled={!photos.length}>
        {busy ? 'Examen des photos…' : i ? 'Relancer l’inspection' : 'Inspecter les photos'}
      </Button>
      {!photos.length && (
        <p className="text-sm text-muted">
          Ajoutez d’abord des photos dans « Documents et photos ».
        </p>
      )}
      {error && <p className="text-sm text-danger">{error}</p>}

      {i && (
        <div className="space-y-5">
          <section className="space-y-2">
            <h4 className="font-semibold">Indices visibles à vérifier ({i.damages.length})</h4>
            {i.damages.length === 0 ? (
              <p className="text-sm text-muted">
                Aucun indice repéré sur ces photos. Cela ne prouve pas l’absence de dommage :
                vérifiez sur place.
              </p>
            ) : (
              <ul className="grid gap-3 sm:grid-cols-2">
                {i.damages.map((d, k) => (
                  <li key={k} className="flex gap-3 rounded-md border border-border p-3 text-sm">
                    {thumb(d.photo) && (
                      // eslint-disable-next-line @next/next/no-img-element -- URL signée temporaire
                      <img
                        src={thumb(d.photo)!}
                        alt={`Photo ${d.photo}`}
                        className="size-16 shrink-0 rounded object-cover"
                      />
                    )}
                    <div className="space-y-1">
                      <p className="font-medium">
                        {DAMAGE_TYPE_LABEL[d.type]} · {d.zone}
                      </p>
                      <p className="text-muted">{d.description}</p>
                      <p className="text-xs text-muted">
                        Photo {d.photo} · confiance {CONFIDENCE_LABEL[d.confidence].toLowerCase()}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {(i.declared_not_visible.length > 0 || i.visible_not_declared.length > 0) && (
            <section className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1 text-sm">
                <h4 className="font-semibold">Annoncé mais non visible</h4>
                {i.declared_not_visible.length ? (
                  <ul className="list-disc pl-5">
                    {i.declared_not_visible.map((x) => (
                      <li key={x}>{x}</li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-muted">Rien à signaler.</p>
                )}
                <p className="text-xs text-muted">
                  Peut simplement ne pas être photographié : demandez au vendeur ou vérifiez en
                  visite.
                </p>
              </div>
              <div className="space-y-1 text-sm">
                <h4 className="font-semibold">Visible mais non annoncé</h4>
                {i.visible_not_declared.length ? (
                  <ul className="list-disc pl-5">
                    {i.visible_not_declared.map((x) => (
                      <li key={x}>{x}</li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-muted">Rien à signaler.</p>
                )}
              </div>
            </section>
          )}

          {i.equipment_visible.length > 0 && (
            <section className="text-sm">
              <h4 className="mb-1 font-semibold">Équipements repérés</h4>
              <p className="text-muted">
                {[...new Set(i.equipment_visible.map((e) => e.name))].join(' · ')}
              </p>
            </section>
          )}
          {i.photo_notes.length > 0 && (
            <p className="text-xs text-muted">Limites des photos : {i.photo_notes.join(' ; ')}</p>
          )}
          <p className="flex gap-2 rounded-md border border-warning/40 p-3 text-xs text-muted">
            <AlertTriangle className="size-4 shrink-0 text-warning" aria-hidden /> Indices produits
            par une IA à partir de photos : ils peuvent être faux ou incomplets. Ce n’est ni une
            expertise ni un contrôle technique. Résultat non enregistré.
          </p>
        </div>
      )}
    </Card>
  );
}
