import Image from 'next/image';
import localFont from 'next/font/local';
import { cn } from '@/lib/cn';

const brandFont = localFont({
  src: '../public/fonts/space-grotesk.ttf',
  display: 'swap',
  weight: '300 700',
  preload: false,
});

/** Monogramme Veyro et signature typographique dédiée. */
export function Logo({ className, compact }: { className?: string; compact?: boolean }) {
  return (
    <span className={cn('inline-flex shrink-0 items-center gap-1.5', className)} aria-label="Veyro">
      <Image
        src="/brand/veyro-symbol.png"
        alt=""
        width={44}
        height={44}
        className="size-11 shrink-0 object-contain"
        sizes="44px"
      />
      {!compact && (
        <span
          className={cn(
            brandFont.className,
            'text-[1.65rem] font-bold leading-none tracking-[-0.065em] text-text',
          )}
          aria-hidden
        >
          veyro
        </span>
      )}
    </span>
  );
}

export { CarArt } from './car-art';
