import Image from 'next/image';
import { cn } from '@/lib/cn';

/** Symbole seul et arc lumineux discret. */
export function Logo({ className, compact }: { className?: string; compact?: boolean }) {
  const size = compact ? 30 : 40;
  return (
    <span
      className={cn(
        'relative inline-grid shrink-0 place-items-center',
        compact ? 'size-9' : 'size-12',
        className,
      )}
      aria-label="Veyro"
    >
      <Image
        src="/brand/veyro-deep-blue.png"
        alt=""
        width={size}
        height={size}
        className="object-contain"
        sizes={`${size}px`}
      />
      <svg
        className="brand-orbit pointer-events-none absolute inset-0 h-full w-full"
        viewBox="0 0 64 64"
        aria-hidden
        focusable="false"
      >
        <circle
          cx="32"
          cy="32"
          r="29"
          fill="none"
          pathLength="100"
          stroke="currentColor"
          strokeWidth="1.2"
          strokeDasharray="18 82"
          strokeLinecap="round"
        />
      </svg>
    </span>
  );
}

export { CarArt } from './car-art';
