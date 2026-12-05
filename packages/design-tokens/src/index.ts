/**
 * Tokens de design CheckCar — source unique pour web (CSS vars) et mobile (objets RN).
 * Le bleu électrique est réservé aux actions principales, liens actifs et focus.
 */
export * from './art';

export const colors = {
  /** Fond de l'app : noir pur (essai demandé). */
  bg: '#000000',
  /** Barre latérale : noir un peu moins foncé que le fond. */
  sidebar: '#0B0C10',
  bgElevated: '#0E141E',
  surface: '#121B28',
  surfaceHover: '#182333',
  border: '#263244',
  text: '#F4F7FB',
  textMuted: '#9AA8BA',
  /** Accent marque : focus, liens actifs, icônes, indicateurs. */
  primary: '#2F80FF',
  primaryLight: '#67A6FF',
  /** Fond des boutons primaires : version assombrie pour un contraste AA avec du texte blanc. */
  action: '#1F6FEB',
  actionHover: '#2563EB',
  onAction: '#FFFFFF',
  success: '#36B37E',
  warning: '#F4B740',
  danger: '#F06464',
} as const;

export const spacing = {
  0: 0,
  1: 4,
  2: 8,
  3: 12,
  4: 16,
  5: 20,
  6: 24,
  8: 32,
  10: 40,
  12: 48,
  16: 64,
} as const;
export const radius = { sm: 6, md: 10, lg: 14, xl: 20, full: 9999 } as const;
export const fontSize = {
  xs: 12,
  sm: 14,
  md: 16,
  lg: 18,
  xl: 22,
  '2xl': 28,
  '3xl': 36,
  '4xl': 48,
} as const;
export const fontWeight = { regular: '400', medium: '500', semibold: '600', bold: '700' } as const;
export const lineHeight = { tight: 1.2, normal: 1.5, relaxed: 1.7 } as const;
export const fontFamily = {
  sans: 'ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
  mono: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
} as const;
export const shadow = {
  sm: '0 1px 2px rgba(0,0,0,0.4)',
  md: '0 8px 24px rgba(0,0,0,0.35)',
  glow: '0 0 0 3px rgba(47,128,255,0.35)',
} as const;

export type ColorToken = keyof typeof colors;

const kebab = (s: string) => s.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`);

/** Variables CSS `--cc-*` injectées dans le layout web. */
export function toCssVars(): string {
  const lines: string[] = [];
  for (const [k, v] of Object.entries(colors)) lines.push(`--cc-${kebab(k)}:${v};`);
  for (const [k, v] of Object.entries(radius)) lines.push(`--cc-radius-${k}:${v}px;`);
  lines.push(`--cc-font-sans:${fontFamily.sans};`, `--cc-font-mono:${fontFamily.mono};`);
  return `:root{${lines.join('')}}`;
}

/** Ratio de contraste WCAG entre deux couleurs hex (#RRGGBB). */
export function contrastRatio(a: string, b: string): number {
  const lum = (hex: string) => {
    const [r, g, bl] = [1, 3, 5].map((i) => {
      const c = parseInt(hex.slice(i, i + 2), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    }) as [number, number, number];
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}
