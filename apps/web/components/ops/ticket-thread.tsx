import type { TicketMessage } from '@checkcar/api-client';
import { cn } from '@/lib/cn';

export function TicketThread({
  messages,
  staffView,
}: {
  messages: TicketMessage[];
  staffView?: boolean;
}) {
  return (
    <ul className="space-y-3">
      {messages.map((m) => (
        <li
          key={m.id}
          className={cn(
            'max-w-[85%] rounded-2xl px-4 py-3 text-sm',
            m.internal
              ? 'mx-auto border border-dashed border-warning/40 bg-warning/5'
              : m.from_staff
                ? 'bg-primary/15'
                : 'ml-auto bg-surface',
          )}
        >
          <p className="mb-1 text-xs text-muted">
            {m.internal
              ? 'Note interne (invisible pour l’utilisateur)'
              : m.from_staff
                ? 'Support CheckCar'
                : staffView
                  ? 'Utilisateur'
                  : 'Vous'}{' '}
            · {new Date(m.created_at).toLocaleString('fr-FR')}
          </p>
          <p className="whitespace-pre-wrap leading-relaxed">{m.body}</p>
        </li>
      ))}
    </ul>
  );
}
