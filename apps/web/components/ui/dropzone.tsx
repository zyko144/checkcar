'use client';

import { useId, useState } from 'react';
import { UploadCloud, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/cn';

/**
 * Zone d'import centrée : titre blanc avec reflet bleu, glisser-déposer ou clic.
 * Accessible au clavier (c'est un vrai <input type=file> derrière le libellé).
 */
export function Dropzone({
  title,
  hint,
  accept,
  multiple,
  capture,
  busy,
  disabled,
  icon: Icon = UploadCloud,
  onFiles,
  className,
}: {
  title: string;
  hint?: string;
  accept: string;
  multiple?: boolean;
  capture?: 'environment' | 'user';
  busy?: boolean;
  disabled?: boolean;
  icon?: LucideIcon;
  onFiles: (files: File[]) => void;
  className?: string;
}) {
  const id = useId();
  const [over, setOver] = useState(false);
  const off = disabled || busy;
  return (
    <label
      htmlFor={id}
      data-over={over}
      onDragOver={(e) => {
        e.preventDefault();
        if (!off) setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        if (!off && e.dataTransfer.files.length) onFiles(Array.from(e.dataTransfer.files));
      }}
      className={cn(
        'dropzone flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-border bg-bg-elevated/60 px-6 py-8 text-center transition-colors hover:border-primary/60',
        off && 'pointer-events-none opacity-60',
        className,
      )}
    >
      <span className="grid size-12 place-items-center rounded-full bg-primary/15 text-primary-light">
        <Icon className={cn('size-6', busy && 'animate-pulse')} aria-hidden />
      </span>
      <span className="text-shimmer text-base font-semibold sm:text-lg">
        {busy ? 'Envoi en cours…' : title}
      </span>
      {hint && <span className="max-w-md text-sm text-muted">{hint}</span>}
      <input
        id={id}
        type="file"
        accept={accept}
        multiple={multiple}
        capture={capture}
        disabled={off}
        className="sr-only"
        onChange={(e) => {
          if (e.target.files?.length) onFiles(Array.from(e.target.files));
          e.target.value = '';
        }}
      />
    </label>
  );
}
