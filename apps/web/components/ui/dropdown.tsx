'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { cn } from '@/lib/cn';

export type DropdownOption = { value: string; label: string };

type Props = {
  options: ReadonlyArray<DropdownOption>;
  value?: string;
  defaultValue?: string;
  name?: string;
  disabled?: boolean;
  required?: boolean;
  id?: string;
  className?: string;
  'aria-label'?: string;
  'aria-invalid'?: boolean;
  'aria-describedby'?: string;
  /** Même forme qu'un <select> natif, pour remplacer sans changer le code appelant. */
  onChange?: (e: { target: { value: string; name?: string } }) => void;
  /** Soumet le formulaire parent dès qu'une option est choisie (filtres). */
  submitOnChange?: boolean;
  size?: 'sm' | 'md';
};

/**
 * Menu déroulant aux couleurs de l'app (remplace le <select> natif du système).
 * Accessible : rôle listbox, flèches, Entrée/Espace, Échap, Début/Fin, saisie d'une lettre.
 * Un <input type="hidden"> transporte la valeur dans les formulaires.
 */
export function Dropdown({
  options,
  value,
  defaultValue,
  name,
  disabled,
  required,
  id,
  className,
  onChange,
  submitOnChange,
  size = 'md',
  ...aria
}: Props) {
  const [inner, setInner] = useState(defaultValue ?? options[0]?.value ?? '');
  const current = value ?? inner;
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const hidden = useRef<HTMLInputElement>(null);
  const listId = useId();
  const selected = options.find((o) => o.value === current) ?? options[0];

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !root.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open]);

  function pick(v: string) {
    setOpen(false);
    if (v === current) return;
    if (value === undefined) setInner(v);
    onChange?.({ target: { value: v, name } });
    if (submitOnChange) {
      if (hidden.current) hidden.current.value = v;
      hidden.current?.form?.requestSubmit();
    }
  }

  function openAt() {
    setActive(
      Math.max(
        0,
        options.findIndex((o) => o.value === current),
      ),
    );
    setOpen(true);
  }

  function onKey(e: React.KeyboardEvent) {
    if (disabled) return;
    if (!open && ['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) {
      e.preventDefault();
      return openAt();
    }
    if (!open) return;
    if (e.key === 'Escape') return setOpen(false);
    if (e.key === 'Tab') return setOpen(false);
    e.preventDefault();
    if (e.key === 'ArrowDown') setActive((a) => Math.min(options.length - 1, a + 1));
    else if (e.key === 'ArrowUp') setActive((a) => Math.max(0, a - 1));
    else if (e.key === 'Home') setActive(0);
    else if (e.key === 'End') setActive(options.length - 1);
    else if (e.key === 'Enter' || e.key === ' ') pick(options[active]!.value);
    else if (e.key.length === 1) {
      const i = options.findIndex((o) => o.label.toLowerCase().startsWith(e.key.toLowerCase()));
      if (i >= 0) setActive(i);
    }
  }

  return (
    <div ref={root} className={cn('relative', className)}>
      {name && <input ref={hidden} type="hidden" name={name} value={current} required={required} />}
      <button
        type="button"
        id={id}
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={open ? `${listId}-${active}` : undefined}
        disabled={disabled}
        onClick={() => (open ? setOpen(false) : openAt())}
        onKeyDown={onKey}
        {...aria}
        className={cn(
          'flex w-full items-center justify-between gap-2 rounded-md border bg-bg-elevated text-left text-text transition-colors hover:border-primary/60 focus:border-primary focus:outline-none disabled:opacity-50',
          aria['aria-invalid'] ? 'border-danger' : 'border-border',
          open && 'border-primary',
          size === 'sm' ? 'h-9 px-2.5 text-sm' : 'h-10 px-3 text-sm',
        )}
      >
        <span className="truncate">{selected?.label ?? '—'}</span>
        <ChevronDown
          className={cn(
            'size-4 shrink-0 text-muted transition-transform',
            open && 'rotate-180 text-primary-light',
          )}
          aria-hidden
        />
      </button>
      {open && (
        <ul
          id={listId}
          role="listbox"
          className="animate-in absolute z-50 mt-1 max-h-64 w-full min-w-44 overflow-auto rounded-lg border border-border bg-surface p-1 shadow-[0_16px_40px_-12px_rgba(0,0,0,0.8)]"
        >
          {options.map((o, i) => {
            const isSel = o.value === current;
            return (
              <li
                key={o.value}
                id={`${listId}-${i}`}
                role="option"
                aria-selected={isSel}
                onMouseEnter={() => setActive(i)}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => pick(o.value)}
                className={cn(
                  'flex cursor-pointer items-center justify-between gap-2 rounded-md px-2.5 py-2 text-sm',
                  i === active && 'bg-primary/15 text-text',
                  isSel ? 'font-medium text-primary-light' : 'text-text',
                )}
              >
                <span className="truncate">{o.label}</span>
                {isSel && <Check className="size-4 shrink-0" aria-hidden />}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
