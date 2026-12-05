'use client';

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useRouter } from 'next/navigation';
import { ExternalLink, Trash2 } from 'lucide-react';
import { deleteCase, type CaseListItem } from '@checkcar/api-client';
import { caseTitle, errorMessage } from '@checkcar/domain';
import { getBrowserSupabase } from '@/lib/supabase/client';
import { CaseCard } from './bits';
import { useToast } from '../ui/toast';

/** Grille de dossiers avec menu contextuel (clic droit, ou touche Menu au clavier) : ouvrir, supprimer. */
export function CaseGrid({ cases }: { cases: CaseListItem[] }) {
  const router = useRouter();
  const toast = useToast();
  const [menu, setMenu] = useState<{ x: number; y: number; c: CaseListItem } | null>(null);
  const [hidden, setHidden] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (!menu) return;
    const close = () => setMenu(null);
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && close();
    window.addEventListener('click', close);
    window.addEventListener('scroll', close, true);
    window.addEventListener('keydown', esc);
    return () => {
      window.removeEventListener('click', close);
      window.removeEventListener('scroll', close, true);
      window.removeEventListener('keydown', esc);
    };
  }, [menu]);

  async function remove(c: CaseListItem) {
    setMenu(null);
    if (!confirm(`Supprimer le dossier « ${caseTitle(c)} » ? Il disparaîtra de vos listes.`))
      return;
    const sb = getBrowserSupabase();
    if (!sb) return;
    setHidden((h) => new Set(h).add(c.id)); // retrait immédiat de l'écran
    try {
      await deleteCase(sb, c.id);
      toast('Dossier supprimé', 'success');
      router.refresh();
    } catch (e) {
      setHidden((h) => {
        const n = new Set(h);
        n.delete(c.id);
        return n;
      });
      toast(errorMessage(e), 'danger');
    }
  }

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {cases
          .filter((c) => !hidden.has(c.id))
          .map((c) => (
            <div
              key={c.id}
              onContextMenu={(e) => {
                e.preventDefault();
                const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
                setMenu({ x: e.clientX || r.left + 24, y: e.clientY || r.top + 24, c });
              }}
            >
              <CaseCard c={c} />
            </div>
          ))}
      </div>
      {menu &&
        createPortal(
          <div
            role="menu"
            aria-label={`Actions pour ${caseTitle(menu.c)}`}
            onClick={(e) => e.stopPropagation()}
            className="animate-in fixed z-50 min-w-52 rounded-lg border border-border bg-surface p-1 shadow-[0_16px_40px_-12px_rgba(0,0,0,0.9)]"
            style={{
              left: Math.min(menu.x, window.innerWidth - 220),
              top: Math.min(menu.y, window.innerHeight - 110),
            }}
          >
            <p className="truncate px-2.5 py-1.5 text-xs text-muted">{caseTitle(menu.c)}</p>
            <button
              role="menuitem"
              autoFocus
              onClick={() => router.push(`/vehicles/${menu.c.id}`)}
              className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-sm hover:bg-primary/15 focus:bg-primary/15 focus:outline-none"
            >
              <ExternalLink className="size-4" aria-hidden /> Ouvrir le dossier
            </button>
            <button
              role="menuitem"
              onClick={() => remove(menu.c)}
              className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-sm text-danger hover:bg-danger/10 focus:bg-danger/10 focus:outline-none"
            >
              <Trash2 className="size-4" aria-hidden /> Supprimer le dossier
            </button>
          </div>,
          document.body,
        )}
    </>
  );
}
