import Image from 'next/image';
import { cn } from '@/lib/cn';

/** Symbole Veyro seul ; le nom reste disponible pour les lecteurs d'écran. */
export function Logo({ className, compact }: { className?: string; compact?: boolean }) {
  const size = compact ? 36 : 48;
  return (
    <span className={cn('inline-flex shrink-0 items-center', className)} aria-label="Veyro">
      <Image
        src="/brand/veyro-blue-glass.png"
        alt=""
        width={size}
        height={size}
        className={cn('shrink-0 object-contain', compact ? 'size-9' : 'size-12')}
        sizes={`${size}px`}
      />
    </span>
  );
}

export { CarArt } from './car-art';
