import type { Metadata } from 'next';
import Link from 'next/link';
import { Bell } from 'lucide-react';
import { listNotifications } from '@checkcar/api-client';
import { MarkAllRead } from '@/components/ops/client';
import { EmptyState, PageHeader } from '@/components/ui/display';
import { cn } from '@/lib/cn';
import { getServerSupabase } from '@/lib/supabase/server';

export const metadata: Metadata = { title: 'Notifications' };

export default async function NotificationsPage() {
  const sb = await getServerSupabase();
  const items = sb ? await listNotifications(sb).catch(() => []) : [];
  const unread = items.some((n) => !n.read_at);
  return (
    <>
      <PageHeader title="Notifications" actions={unread ? <MarkAllRead /> : undefined} />
      {items.length === 0 ? (
        <EmptyState
          icon={Bell}
          title="Aucune notification"
          description="Rapports prêts, réponses du support et décisions de vérification apparaîtront ici."
        />
      ) : (
        <ul className="space-y-2">
          {items.map((n) => {
            const body = (
              <div
                className={cn(
                  'rounded-xl border p-4',
                  n.read_at ? 'border-white/5 bg-surface/50' : 'border-primary/40 bg-primary/10',
                )}
              >
                <p className="flex items-center gap-2 font-medium">
                  {!n.read_at && (
                    <span className="size-2 rounded-full bg-primary-light" aria-label="Non lue" />
                  )}
                  {n.title}
                </p>
                {n.body && <p className="mt-1 text-sm text-muted">{n.body}</p>}
                <p className="mt-1 text-xs text-muted">
                  {new Date(n.created_at).toLocaleString('fr-FR')}
                </p>
              </div>
            );
            return (
              <li key={n.id}>
                {n.link?.startsWith('/') ? (
                  <Link href={n.link} className="lift block">
                    {body}
                  </Link>
                ) : (
                  body
                )}
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
