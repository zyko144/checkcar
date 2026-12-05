import Link from 'next/link';

const LINKS = [
  ['/admin', 'Santé'],
  ['/admin/users', 'Utilisateurs & organisations'],
  ['/admin/support', 'Support'],
  ['/admin/reports', 'Signalements'],
  ['/admin/organizations', 'Vérifications pro'],
  ['/admin/knowledge', 'Connaissances'],
  ['/admin/plans', 'Offres & adaptateurs'],
  ['/admin/data-requests', 'RGPD'],
  ['/admin/audit', 'Journal'],
] as const;

export function AdminNav({ current }: { current: string }) {
  return (
    <nav aria-label="Administration" className="mb-8 flex flex-wrap gap-1.5">
      {LINKS.map(([href, label]) => (
        <Link
          key={href}
          href={href}
          aria-current={current === href ? 'page' : undefined}
          className={`rounded-full px-3.5 py-1.5 text-sm font-medium ${current === href ? 'tab-sheen bg-black text-white ring-1 ring-primary/50' : 'text-muted hover:bg-surface hover:text-text'}`}
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}
