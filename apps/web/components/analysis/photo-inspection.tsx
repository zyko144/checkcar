'use client';

import { useEffect, useState } from 'react';
import { AlertTriangle, Eye, Sparkles } from 'lucide-react';
import { CONFIDENCE_LABEL, DAMAGE_TYPE_LABEL, type PhotoInspection } from '@checkcar/schemas';
import { errorMessage } from '@checkcar/domain';
import { Button } from '../ui/button';
import { Card } from '../ui/display';
import { Modal } from '../ui/modal';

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
  const [open, setOpen] = useState(false);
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
      setOpen(true);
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
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h3 className="flex items-center gap-3 text-lg font-semibold">
            <span className="grid size-9 place-items-center rounded-xl bg-primary/15 text-primary-light">
              <Eye className="size-[18px]" aria-hidden />
            </span>
            Inspection visuelle des photos
          </h3>
          <p className="text-sm text-muted">
            L’IA repère rayures, chocs, corrosion, voyants… sur les {photos.length} photo(s) du
            dossier.
          </p>
        </div>
        <div className="flex gap-2">
          {i && (
            <Button variant="secondary" onClick={() => setOpen(true)}>
              Voir le résultat
            </Button>
          )}
          <Button variant="dark" onClick={run} loading={busy} disabled={!photos.length}>
            <Sparkles className="size-4" aria-hidden />{' '}
            {busy ? 'Examen…' : i ? 'Relancer' : 'Inspecter'}
          </Button>
        </div>
      </div>
      <details className="text-sm">
        <summary className="cursor-pointer text-muted hover:text-text">
          Comparer avec les options annoncées (facultatif)
        </summary>
        <textarea
          value={declared}
          onChange={(e) => setDeclared(e.target.value)}
          maxLength={2000}
          rows={3}
          placeholder="GPS, caméra de recul, toit ouvrant…"
          aria-label="Options annoncées"
          className="mt-2 w-full rounded-md border border-border bg-bg-elevated px-3 py-2"
        />
      </details>
      {!photos.length && (
        <p className="text-sm text-muted">
          Ajoutez d’abord des photos dans « Documents et photos ».
        </p>
      )}
      {error && <p className="text-sm text-danger">{error}</p>}

      <Modal
        open={open && !!i}
        onClose={() => setOpen(false)}
        title="Résultat de l’inspection visuelle"
        size="lg"
      >
        {i && (
          <div className="space-y-8">
            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="rounded-xl bg-bg-elevated p-3">
                <p className="text-2xl font-bold tabular-nums">{i.damages.length}</p>
                <p className="text-xs text-muted">Indice(s) visible(s)</p>
              </div>
              <div className="rounded-xl bg-bg-elevated p-3">
                <p className="text-2xl font-bold tabular-nums">{i.equipment_visible.length}</p>
                <p className="text-xs text-muted">Équipement(s) repéré(s)</p>
              </div>
              <div className="rounded-xl bg-bg-elevated p-3">
                <p className="text-2xl font-bold tabular-nums">{i.declared_not_visible.length}</p>
                <p className="text-xs text-muted">Option(s) non visible(s)</p>
              </div>
            </div>

            <section className="space-y-3">
              <h4 className="font-semibold">Indices à vérifier sur place</h4>
              {i.damages.length === 0 ? (
                <p className="text-sm text-muted">
                  Rien de repéré sur ces photos. Cela ne prouve pas l’absence de dommage.
                </p>
              ) : (
                <ul className="grid gap-3 sm:grid-cols-2">
                  {i.damages.map((d, k) => (
                    <li key={k} className="flex gap-3 rounded-xl bg-bg-elevated p-3 text-sm">
                      {thumb(d.photo) ? (
                        // eslint-disable-next-line @next/next/no-img-element -- URL signée temporaire
                        <img
                          src={thumb(d.photo)!}
                          alt={`Photo ${d.photo}`}
                          className="size-20 shrink-0 rounded-lg object-cover"
                        />
                      ) : (
                        <span className="grid size-20 shrink-0 place-items-center rounded-lg bg-surface text-xs text-muted">
                          Photo {d.photo}
                        </span>
                      )}
                      <div className="min-w-0 space-y-1">
                        <p className="font-semibold">{DAMAGE_TYPE_LABEL[d.type]}</p>
                        <p className="text-primary-light">{d.zone}</p>
                        <p className="text-muted">{d.description}</p>
                        <p className="text-xs text-muted">
                          Confiance {CONFIDENCE_LABEL[d.confidence].toLowerCase()}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {(i.declared_not_visible.length > 0 || i.visible_not_declared.length > 0) && (
              <section className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2 rounded-xl bg-bg-elevated p-4 text-sm">
                  <h4 className="font-semibold">Annoncé, non visible</h4>
                  {i.declared_not_visible.length ? (
                    <ul className="space-y-1">
                      {i.declared_not_visible.map((x) => (
                        <li key={x}>• {x}</li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-muted">Rien.</p>
                  )}
                  <p className="text-xs text-muted">
                    Peut ne pas être photographié : demandez au vendeur.
                  </p>
                </div>
                <div className="space-y-2 rounded-xl bg-bg-elevated p-4 text-sm">
                  <h4 className="font-semibold">Visible, non annoncé</h4>
                  {i.visible_not_declared.length ? (
                    <ul className="space-y-1">
                      {i.visible_not_declared.map((x) => (
                        <li key={x}>• {x}</li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-muted">Rien.</p>
                  )}
                </div>
              </section>
            )}

            {i.equipment_visible.length > 0 && (
              <section className="space-y-2">
                <h4 className="font-semibold">Équipements repérés</h4>
                <div className="flex flex-wrap gap-2">
                  {[...new Set(i.equipment_visible.map((e) => e.name))].map((n) => (
                    <span key={n} className="rounded-full bg-primary/10 px-3 py-1 text-sm">
                      {n}
                    </span>
                  ))}
                </div>
              </section>
            )}

            <p className="flex gap-2 text-xs text-muted">
              <AlertTriangle className="size-4 shrink-0 text-warning" aria-hidden />
              Déduction IA à partir de photos, possiblement fausse ou incomplète. Ni expertise ni
              contrôle technique.
              {i.photo_notes.length > 0 && ` Limites : ${i.photo_notes.join(' ; ')}.`}
            </p>
          </div>
        )}
      </Modal>
    </Card>
  );
}
