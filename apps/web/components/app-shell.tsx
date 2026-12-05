'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { Bell, CircleHelp, Menu, X } from 'lucide-react';
import { Logo } from './logo';
import { cn } from '@/lib/cn';
import { APP_SECTIONS, PRO_SECTIONS, type Section } from '@/lib/nav';

const VARIANTS = {
  app: {
    sections: APP_SECTIONS,
    base: '',
    badge: undefined,
    switchLink: { href: '/pro', label: 'Espace professionnel →' },
  },
  pro: {
    sections: PRO_SECTIONS,
    base: '/pro',
    badge: 'PRO',
    switchLink: { href: '/dashboard', label: '← Espace particulier' },
  },
} as const;

/** Les icônes (composants) restent côté client : le layout serveur ne passe qu'une variante. */
export function AppShell({
  variant,
  children,
}: {
  variant: keyof typeof VARIANTS;
  children: React.ReactNode;
}) {
  const { sections, base, badge, switchLink } = VARIANTS[variant];
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const href = (s: Section) => (s.slug ? `${base}/${s.slug}`.replace('//', '/') : base || '/');

  const nav = (
    <nav aria-label="Navigation principale" className="flex flex-1 flex-col gap-1">
      {sections.map((s) => {
        const h = href(s);
        const active = pathname === h;
        return (
          <Link
            key={h}
            href={h}
            onClick={() => setOpen(false)}
            aria-current={active ? 'page' : undefined}
            className={cn(
              'flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors',
              active
                ? 'bg-primary/15 text-text shadow-[inset_2px_0_0_var(--cc-primary)]'
                : 'text-muted hover:bg-surface hover:text-text',
            )}
          >
            <s.icon className={cn('size-4', active && 'text-primary')} aria-hidden />
            {s.label}
          </Link>
        );
      })}
      <Link
        href={switchLink.href}
        className="mt-auto rounded-md px-3 py-2 text-sm text-primary-light hover:bg-surface"
      >
        {switchLink.label}
      </Link>
    </nav>
  );

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[248px_1fr]">
      <aside className="hidden border-r border-border bg-bg-elevated p-4 lg:flex lg:flex-col lg:gap-6">
        <Link href="/" className="px-2 pt-1">
          <Logo />
          {badge && (
            <span className="ml-1 align-top text-xs font-semibold text-primary">{badge}</span>
          )}
        </Link>
        {nav}
      </aside>

      {open && (
        <div
          className="fixed inset-0 z-40 lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Menu"
        >
          <div className="absolute inset-0 bg-black/70" onClick={() => setOpen(false)} />
          <aside className="animate-in absolute inset-y-0 left-0 flex w-72 flex-col gap-6 border-r border-border bg-bg-elevated p-4">
            <div className="flex items-center justify-between">
              <Logo />
              <button
                onClick={() => setOpen(false)}
                aria-label="Fermer le menu"
                className="text-muted"
              >
                <X className="size-5" />
              </button>
            </div>
            {nav}
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-border bg-bg/85 px-4 backdrop-blur lg:px-8">
          <button className="lg:hidden" onClick={() => setOpen(true)} aria-label="Ouvrir le menu">
            <Menu className="size-5" />
          </button>
          <input
            type="search"
            placeholder="Rechercher…"
            aria-label="Rechercher"
            className="h-9 w-full max-w-sm rounded-full border border-border bg-surface px-4 text-sm placeholder:text-muted focus:border-primary focus:outline-none"
          />
          <div className="ml-auto flex items-center gap-1">
            <button aria-label="Aide" className="rounded-md p-2 text-muted hover:text-text">
              <CircleHelp className="size-5" />
            </button>
            <button
              aria-label="Notifications"
              className="rounded-md p-2 text-muted hover:text-text"
            >
              <Bell className="size-5" />
            </button>
            <span
              aria-label="Mon compte"
              className="ml-1 grid size-8 place-items-center rounded-full bg-primary/25 text-xs font-semibold text-primary-light"
            >
              ?
            </span>
          </div>
        </header>
        <main id="main" className="animate-in mx-auto w-full max-w-6xl flex-1 px-4 py-8 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
