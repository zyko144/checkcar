'use client';

import Link from 'next/link';
import { Dropdown } from './ui/dropdown';
import { usePathname, useRouter } from 'next/navigation';
import { useState } from 'react';
import { Bell, Building2, CircleHelp, LogOut, Menu, Settings, X } from 'lucide-react';
import { ORG_ROLE_LABEL, type OrgRole } from '@checkcar/domain';
import { Logo } from './logo';
import { SectionIntro } from './section-intro';
import { paymentsEnabled } from '@/lib/beta';
import { cn } from '@/lib/cn';
import { APP_SECTIONS, PRO_SECTIONS, type Section } from '@/lib/nav';
import { ACTIVE_ORG_COOKIE } from '@/lib/supabase/config';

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

type Props = {
  variant: keyof typeof VARIANTS;
  user: { id: string; displayName: string; email: string };
  introsSeen?: string[];
  orgs?: { id: string; name: string; role: OrgRole }[];
  activeOrgId?: string;
  adminHref?: string | null;
  unread?: number;
  children: React.ReactNode;
};

const initials = (name: string) =>
  name
    .split(/[\s@.]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('') || '?';

/** Les icônes (composants) restent côté client : le layout serveur ne passe que des données simples. */
export function AppShell({
  variant,
  user,
  orgs = [],
  activeOrgId,
  adminHref,
  unread = 0,
  introsSeen = [],
  children,
}: Props) {
  const { sections, base, badge, switchLink } = VARIANTS[variant];
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  // lien cliqué, tant que la page affichée n'a pas encore changé
  const [pending, setPending] = useState<{ to: string; from: string } | null>(null);
  const clicked = pending && pending.from === pathname ? pending.to : null;
  const href = (s: Section) => (s.slug ? `${base}/${s.slug}`.replace('//', '/') : base || '/');

  function switchOrg(id: string) {
    document.cookie = `${ACTIVE_ORG_COOKIE}=${id}; path=/; max-age=31536000; samesite=lax`;
    router.refresh();
  }

  const nav = (
    <nav aria-label="Navigation principale" className="flex flex-1 flex-col gap-1">
      {variant === 'pro' && orgs.length > 0 && (
        <div className="mb-3">
          <span className="mb-1 flex items-center gap-1.5 px-1 text-xs text-muted">
            <Building2 className="size-3.5" aria-hidden /> Organisation
          </span>
          <Dropdown
            aria-label="Organisation active"
            size="sm"
            value={activeOrgId}
            onChange={(e) => switchOrg(e.target.value)}
            options={orgs.map((o) => ({
              value: o.id,
              label: `${o.name} · ${ORG_ROLE_LABEL[o.role]}`,
            }))}
          />
        </div>
      )}
      {sections.map((s) => {
        const h = href(s);
        // surbrillance immédiate au clic, sans attendre la fin du chargement de la page
        const active = (clicked ?? pathname) === h;
        return (
          <Link
            key={active ? `${h}-on` : h}
            href={h}
            onClick={() => {
              setPending({ to: h, from: pathname });
              setOpen(false);
            }}
            aria-current={active ? 'page' : undefined}
            className={cn(
              '-ml-4 flex items-center gap-3 rounded-r-full py-2.5 pl-7 pr-4 text-[15px] font-medium transition-colors',
              active
                ? 'tab-sheen bg-black text-white ring-1 ring-white/10'
                : 'text-muted hover:bg-surface hover:text-text',
            )}
          >
            <s.icon
              className={cn('size-5', (active || s.highlight) && 'text-primary-light')}
              aria-hidden
            />
            {s.highlight ? <span className="text-shimmer font-semibold">{s.label}</span> : s.label}
          </Link>
        );
      })}
      {adminHref && (
        <Link
          href={adminHref}
          className="mt-4 rounded-md px-3 py-2 text-sm text-muted hover:bg-surface hover:text-text"
        >
          Administration
        </Link>
      )}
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
      <div className="ambient" aria-hidden />
      <aside className="hidden border-r border-border bg-sidebar p-4 lg:flex lg:flex-col lg:gap-6">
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
          <aside className="animate-in absolute inset-y-0 left-0 flex w-72 flex-col gap-6 border-r border-border bg-sidebar p-4">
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
          <Link href={base || '/dashboard'} className="lg:hidden" aria-label="Accueil Veyro">
            <Logo compact />
          </Link>
          {!paymentsEnabled() && (
            <span className="shrink-0 rounded-full bg-primary/15 px-2.5 py-0.5 text-xs font-medium text-primary-light">
              Bêta<span className="hidden sm:inline"> gratuite</span>
            </span>
          )}
          <div className="ml-auto flex items-center gap-1">
            <Link
              href="/support?avis=1"
              className="hidden rounded-md px-2.5 py-1.5 text-sm text-muted hover:bg-surface hover:text-text sm:inline"
            >
              Donner mon avis
            </Link>
            <Link
              href="/support"
              aria-label="Aide et support"
              className="rounded-md p-2 text-muted hover:text-text"
            >
              <CircleHelp className="size-5" />
            </Link>
            <Link
              href="/notifications"
              aria-label={unread ? `Notifications (${unread} non lues)` : 'Notifications'}
              className="relative rounded-md p-2 text-muted hover:text-text"
            >
              <Bell className="size-5" />
              {unread > 0 && (
                <span className="absolute right-0.5 top-0.5 grid min-w-4 place-items-center rounded-full bg-action px-1 text-[10px] font-semibold leading-4 text-on-action">
                  {unread > 9 ? '9+' : unread}
                </span>
              )}
            </Link>
            <details className="relative ml-1">
              <summary
                aria-label="Mon compte"
                className="grid size-8 cursor-pointer list-none place-items-center rounded-full bg-action text-xs font-semibold text-on-action"
              >
                {initials(user.displayName)}
              </summary>
              <div className="animate-in absolute right-0 mt-2 w-64 rounded-lg border border-border bg-surface p-2 shadow-xl">
                <div className="border-b border-border px-3 pb-2 pt-1">
                  <p className="truncate text-sm font-medium">{user.displayName}</p>
                  <p className="truncate text-xs text-muted">{user.email}</p>
                </div>
                <Link
                  href="/settings"
                  className="mt-1 flex items-center gap-2 rounded-md px-3 py-2 text-sm hover:bg-bg-elevated"
                >
                  <Settings className="size-4" aria-hidden /> Paramètres
                </Link>
                <form action="/auth/logout" method="post">
                  <button className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm text-danger hover:bg-bg-elevated">
                    <LogOut className="size-4" aria-hidden /> Se déconnecter
                  </button>
                </form>
              </div>
            </details>
          </div>
        </header>
        <main
          id="main"
          className="animate-in mx-auto w-full max-w-6xl flex-1 px-4 pb-[max(2rem,env(safe-area-inset-bottom))] pt-6 sm:pt-8 lg:px-8"
        >
          {children}
        </main>
        <SectionIntro userId={user.id} seen={introsSeen} />
      </div>
    </div>
  );
}
