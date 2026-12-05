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

/** Détourage transparent et optiques dans le même repère, sans recadrage responsive. */
export function CarArt({ className }: { className?: string }) {
  return (
    <div className={cn('car-art relative isolate', className)} aria-hidden>
      <div className="car-art-ground" />
      <Image
        src="/brand/checkcar-car-cutout.webp"
        alt=""
        width={1536}
        height={1024}
        sizes="(min-width: 640px) 576px, 100vw"
        preload
        className="relative h-auto w-full"
      />
      <svg
        viewBox="0 0 1536 1024"
        className="car-headlights pointer-events-none absolute inset-0 h-full w-full text-text"
        focusable="false"
      >
        {/* Coordonnées relevées sur le détourage 1536 × 1024. */}
        <g className="car-headlight-halo" fill="currentColor">
          <ellipse cx="285" cy="514" rx="68" ry="17" transform="rotate(7 285 514)" />
          <ellipse cx="1000" cy="509" rx="95" ry="18" transform="rotate(-8 1000 509)" />
        </g>
        <g fill="currentColor" className="car-headlight-lenses">
          <path d="M234 495 L272 502 L272 524 L233 519 Z M286 505 L324 510 L320 530 L285 525 Z" />
          <path d="M923 510 L963 505 L959 523 L923 528 Z M980 503 L1017 497 L1012 517 L978 521 Z M1045 491 L1080 485 L1076 507 L1043 512 Z" />
        </g>
        <g
          fill="none"
          stroke="currentColor"
          strokeWidth="5"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M228 493 L225 524 L267 534 M278 531 L335 536 L359 518 M244 480 L374 503" />
          <path d="M886 502 L1096 473 M925 535 L1005 528 M1019 531 L1087 522 L1103 491" />
        </g>
      </svg>
    </div>
  );
}
