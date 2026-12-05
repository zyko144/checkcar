'use client';

import { createContext, useCallback, useContext, useState } from 'react';
import { X } from 'lucide-react';
import { Badge, type Tone } from './display';

type Toast = { id: number; tone: Tone; message: string };
const Ctx = createContext<(message: string, tone?: Tone) => void>(() => {});

export const useToast = () => useContext(Ctx);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const dismiss = (id: number) => setToasts((t) => t.filter((x) => x.id !== id));
  const push = useCallback((message: string, tone: Tone = 'info') => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, tone, message }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 5000);
  }, []);

  return (
    <Ctx.Provider value={push}>
      {children}
      <div
        aria-live="polite"
        className="fixed bottom-4 right-4 z-50 flex w-[min(92vw,380px)] flex-col gap-2"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            className="animate-in flex items-start gap-3 rounded-lg border border-border bg-surface p-4 shadow-lg"
          >
            <Badge tone={t.tone}>
              {t.tone === 'danger' ? 'Erreur' : t.tone === 'success' ? 'Succès' : 'Info'}
            </Badge>
            <p className="flex-1 text-sm">{t.message}</p>
            <button
              onClick={() => dismiss(t.id)}
              aria-label="Fermer la notification"
              className="text-muted hover:text-text"
            >
              <X className="size-4" />
            </button>
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}
