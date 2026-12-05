'use client';

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { getBrowserSupabase } from '@/lib/supabase/client';
import { INTROS, introSegments } from '@/lib/intros';
import { Button } from './ui/button';
import { Modal } from './ui/modal';

/**
 * Présentation de la section à la première ouverture, une seule fois par compte :
 * les pages vues sont enregistrées dans profiles.preferences.intros_seen (suivi sur tous les appareils).
 */
export function SectionIntro({ userId, seen }: { userId: string; seen: string[] }) {
  const pathname = usePathname().replace(/\/$/, '') || '/';
  const [done, setDone] = useState<Set<string>>(() => new Set(seen));
  const [open, setOpen] = useState<string | null>(null);

  useEffect(() => {
    // différé : la page s'affiche d'abord, la présentation arrive ensuite
    const t = setTimeout(
      () => setOpen(INTROS[pathname] && !done.has(pathname) ? pathname : null),
      350,
    );
    return () => clearTimeout(t);
  }, [pathname, done]);

  async function close() {
    if (!open) return;
    const key = open;
    setOpen(null);
    const next = new Set(done).add(key);
    setDone(next);
    const sb = getBrowserSupabase();
    if (!sb) return;
    // fusion avec les autres préférences (e-mails…) : relire puis écrire
    const { data } = await sb.from('profiles').select('preferences').eq('id', userId).maybeSingle();
    const prefs = (data?.preferences as Record<string, unknown> | null) ?? {};
    await sb
      .from('profiles')
      .update({ preferences: { ...prefs, intros_seen: [...next] } })
      .eq('id', userId);
  }

  const intro = open ? INTROS[open] : null;
  return (
    <Modal open={!!intro} onClose={close} title={intro?.title ?? ''}>
      {intro && (
        <div className="space-y-5">
          <div className="space-y-3">
            {intro.lines.map((line) => (
              <p key={line} className="leading-relaxed text-muted">
                {introSegments(line).map((s, i) =>
                  s.strong ? (
                    <strong key={i} className="text-shimmer font-semibold">
                      {s.text}
                    </strong>
                  ) : (
                    <span key={i}>{s.text}</span>
                  ),
                )}
              </p>
            ))}
          </div>
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="tertiary" onClick={close}>
              Passer
            </Button>
            <Button onClick={close}>C’est parti</Button>
          </div>
        </div>
      )}
    </Modal>
  );
}
