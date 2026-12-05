import { carFrontArt, logoArt } from '@checkcar/design-tokens';
import { cn } from '@/lib/cn';

/** Logo CheckCar : silhouette de voiture en trait bleu + wordmark. */
export function Logo({ className, compact }: { className?: string; compact?: boolean }) {
  return (
    <span className={cn('inline-flex items-center gap-2 font-semibold tracking-tight', className)}>
      <svg viewBox={logoArt.viewBox} className="h-6 w-auto" aria-hidden>
        <defs>
          <linearGradient id="cc-logo" x1="0" x2="1">
            <stop offset="0" stopColor="#67A6FF" />
            <stop offset="1" stopColor="#2F80FF" />
          </linearGradient>
        </defs>
        <path
          d={logoArt.roof}
          fill="none"
          stroke="url(#cc-logo)"
          strokeWidth="4.5"
          strokeLinecap="round"
        />
        <path
          d={logoArt.window}
          fill="none"
          stroke="#2F80FF"
          strokeWidth="3"
          strokeLinecap="round"
          opacity=".7"
        />
      </svg>
      {!compact && <span className="text-lg">CheckCar</span>}
    </span>
  );
}

/** Illustration générée : voiture de face, phares LED bleus. */
export function CarArt({ className }: { className?: string }) {
  const a = carFrontArt;
  return (
    <svg viewBox={a.viewBox} className={className} aria-hidden>
      <defs>
        <linearGradient id="cc-body" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1A2433" />
          <stop offset="1" stopColor="#06080C" />
        </linearGradient>
        <radialGradient id="cc-glow">
          <stop offset="0" stopColor="#2F80FF" stopOpacity=".55" />
          <stop offset="1" stopColor="#2F80FF" stopOpacity="0" />
        </radialGradient>
        <filter id="cc-blur" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="5" />
        </filter>
      </defs>
      <ellipse {...a.glow} fill="url(#cc-glow)" />
      <path d={a.wheelL} fill="#05070A" />
      <path d={a.wheelR} fill="#05070A" />
      <path d={a.cabin} fill="#0B1018" stroke="#263244" />
      <path d={a.windshield} fill="#101826" />
      <path d={a.body} fill="url(#cc-body)" stroke="#263244" />
      <path d={a.hood} fill="#ffffff" opacity=".05" />
      <g filter="url(#cc-blur)" opacity=".9">
        <path d={a.lightL} fill="#2F80FF" />
        <path d={a.lightR} fill="#2F80FF" />
      </g>
      <path d={a.lightL} fill="#0E1A2E" stroke="#67A6FF" strokeWidth="1.5" />
      <path d={a.lightR} fill="#0E1A2E" stroke="#67A6FF" strokeWidth="1.5" />
      <path d={a.drlL} fill="none" stroke="#DCEBFF" strokeWidth="3" strokeLinecap="round" />
      <path d={a.drlR} fill="none" stroke="#DCEBFF" strokeWidth="3" strokeLinecap="round" />
      <path d={a.grille} fill="#05070A" stroke="#263244" />
      <path d={a.intake} fill="#05070A" stroke="#1C2634" />
    </svg>
  );
}
