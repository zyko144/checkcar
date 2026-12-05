import Image from 'next/image';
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

/** Visuel décoratif généré par IA, fondu dans le fond de l'accueil. */
export function CarArt({ className }: { className?: string }) {
  return (
    <div className={cn('relative isolate', className)} aria-hidden>
      <Image
        src="/brand/checkcar-hero.webp"
        alt=""
        width={1536}
        height={1024}
        sizes="(min-width: 640px) 576px, 100vw"
        preload
        className="h-auto w-full"
        style={{
          maskImage: 'radial-gradient(ellipse 66% 62% at 50% 50%, black 50%, transparent 85%)',
        }}
      />
    </div>
  );
}
