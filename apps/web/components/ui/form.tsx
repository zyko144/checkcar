import { useId } from 'react';
import { cn } from '@/lib/cn';
import { Dropdown } from './dropdown';

const control =
  'w-full rounded-md border bg-bg-elevated px-3 h-10 text-sm text-text placeholder:text-muted/70 transition-colors focus:border-primary focus:outline-none aria-[invalid=true]:border-danger';

type FieldProps = {
  label: string;
  error?: string;
  hint?: string;
  children: (id: string, describedBy?: string) => React.ReactNode;
};

/** Libellé + aide + erreur accessibles autour d'un contrôle. */
export function Field({ label, error, hint, children }: FieldProps) {
  const id = useId();
  const describedBy = error ? `${id}-err` : hint ? `${id}-hint` : undefined;
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-medium">
        {label}
      </label>
      {children(id, describedBy)}
      {error ? (
        <p id={`${id}-err`} className="text-sm text-danger" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-xs text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

type InputProps = React.InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  error?: string;
  hint?: string;
  /** Valeur détectée automatiquement : contour néon bleu animé autour du champ. */
  glow?: boolean;
};

/** Contour néon : une lueur bleue tourne autour du champ (désactivée si « réduire les animations »). */
const Neon = ({ on, children }: { on?: boolean; children: React.ReactNode }) =>
  on ? (
    <div className="neon-field">
      <span aria-hidden className="neon-ring" />
      {children}
    </div>
  ) : (
    <>{children}</>
  );

export function Input({ label, error, hint, className, glow, ...props }: InputProps) {
  return (
    <Field label={label} error={error} hint={hint}>
      {(id, describedBy) => (
        <Neon on={glow}>
          <input
            id={id}
            aria-invalid={!!error}
            aria-describedby={describedBy}
            className={cn(control, glow ? 'border-transparent' : 'border-border', className)}
            {...props}
          />
        </Neon>
      )}
    </Field>
  );
}

type SelectProps = {
  label: string;
  error?: string;
  options: ReadonlyArray<{ value: string; label: string }>;
  name?: string;
  value?: string | number;
  defaultValue?: string | number;
  disabled?: boolean;
  required?: boolean;
  className?: string;
  onChange?: (e: { target: { value: string; name?: string } }) => void;
  glow?: boolean;
  hint?: string;
};

/** Liste de choix aux couleurs de l'app (voir Dropdown). */
export function Select({
  label,
  error,
  options,
  className,
  value,
  defaultValue,
  glow,
  hint,
  ...props
}: SelectProps) {
  return (
    <Field label={label} error={error} hint={hint}>
      {(id, describedBy) => (
        <Neon on={glow}>
          <Dropdown
            id={id}
            aria-invalid={!!error}
            aria-describedby={describedBy}
            className={className}
            options={options}
            value={value === undefined ? undefined : String(value)}
            defaultValue={defaultValue === undefined ? undefined : String(defaultValue)}
            {...props}
          />
        </Neon>
      )}
    </Field>
  );
}

export function Checkbox({
  label,
  error,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & { label: React.ReactNode; error?: string }) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="flex items-start gap-2 text-sm">
        <input
          id={id}
          type="checkbox"
          aria-invalid={!!error}
          className="mt-0.5 size-4 accent-[var(--cc-primary)]"
          {...props}
        />
        <span>{label}</span>
      </label>
      {error && (
        <p className="mt-1 text-sm text-danger" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
