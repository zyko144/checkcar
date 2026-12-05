import { logoArt } from '@checkcar/design-tokens';
import { cn } from '@/lib/cn';

/** Signature vectorielle partagée avec le mobile : voiture et coche. */
export function Logo({ className, compact }: { className?: string; compact?: boolean }) {
  return (
    <span
      className={cn('inline-flex items-center gap-2 font-semibold tracking-tight', className)}
      aria-label={compact ? 'CheckCar' : undefined}
    >
      <svg viewBox={logoArt.viewBox} className="h-7 w-auto text-primary-light" aria-hidden>
        <path
          d={logoArt.roof}
          fill="none"
          stroke="currentColor"
          strokeWidth="4.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d={logoArt.window}
          fill="none"
          className="text-primary"
          stroke="currentColor"
          strokeWidth="4.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      {!compact && (
        <span className="text-lg">
          Check<span className="text-primary-light">Car</span>
        </span>
      )}
    </span>
  );
}

export { CarArt } from './car-art';
