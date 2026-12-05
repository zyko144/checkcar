'use client';

import { useEffect, useRef, useState } from 'react';
import { ClipboardCheck, FileText, Info, Share2, ShieldCheck, Sparkles } from 'lucide-react';
import { cn } from '@/lib/cn';

export const CASE_SECTIONS = [
  { id: 'analyse', label: 'Analyse', icon: Sparkles },
  { id: 'infos', label: 'Informations', icon: Info },
  { id: 'histovec', label: 'HistoVec', icon: ShieldCheck },
  { id: 'visite', label: 'Visite', icon: ClipboardCheck },
  { id: 'documents', label: 'Documents', icon: FileText },
  { id: 'partage', label: 'Partage', icon: Share2 },
] as const;

/** Menu collant qui suit la section affichée. */
export function SectionNav() {
  const [active, setActive] = useState<string>('analyse');
  const lock = useRef(0);
  useEffect(() => {
    const obs = new IntersectionObserver(
      (entries) => {
        if (Date.now() < lock.current) return; // défilement lancé par un clic : on garde l'onglet choisi
        const top = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (top) setActive(top.target.id);
      },
      { rootMargin: '-80px 0px -60% 0px' },
    );
    CASE_SECTIONS.forEach((s) => {
      const el = document.getElementById(s.id);
      if (el) obs.observe(el);
    });
    return () => obs.disconnect();
  }, []);
  return (
    <nav
      aria-label="Sections du dossier"
      className="sticky top-0 z-10 -mx-4 mb-10 flex gap-1.5 overflow-x-auto border-b border-border bg-bg/85 px-4 py-2.5 backdrop-blur lg:-mx-8 lg:px-8"
    >
      {CASE_SECTIONS.map(({ id, label, icon: Icon }) => (
        <a
          key={id}
          href={`#${id}`}
          aria-current={active === id ? 'true' : undefined}
          className={cn(
            'inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors',
            active === id
              ? 'bg-action text-on-action shadow-[0_0_0_3px_rgba(31,111,235,0.25)]'
              : 'text-muted hover:bg-surface hover:text-text',
          )}
        >
          <Icon className="size-4" aria-hidden /> {label}
        </a>
      ))}
    </nav>
  );
}
