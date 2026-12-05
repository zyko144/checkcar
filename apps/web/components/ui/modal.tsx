'use client';

import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';

/** Modale basée sur <dialog> natif (focus trap + Échap gérés par le navigateur). */
export function Modal({
  open,
  onClose,
  title,
  children,
  size = 'md',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  size?: 'md' | 'lg';
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      aria-labelledby="modal-title"
      className={`m-auto max-h-[90dvh] rounded-2xl border border-border bg-surface p-0 text-text backdrop:bg-black/75 backdrop:backdrop-blur-sm open:animate-in ${size === 'lg' ? 'w-[min(94vw,860px)]' : 'w-[min(92vw,520px)]'}`}
    >
      <div className="flex items-center justify-between border-b border-border px-5 py-4">
        <h2 id="modal-title" className="font-semibold">
          {title}
        </h2>
        <button onClick={onClose} aria-label="Fermer" className="text-muted hover:text-text">
          <X className="size-5" />
        </button>
      </div>
      <div className="max-h-[calc(90dvh-64px)] overflow-y-auto p-6">{children}</div>
    </dialog>
  );
}
