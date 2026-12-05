/**
 * Illustrations de marque générées (SVG), partagées web (<svg>) et mobile (react-native-svg).
 * Aucune marque automobile réelle : silhouette générique.
 */
export const logoArt = {
  viewBox: '0 0 100 40',
  roof: 'M4 30 C14 22 22 14 40 12 C54 10 64 13 72 20 L86 23 C93 25 96 28 96 32',
  window: 'M30 21 C40 16 52 15 64 19',
} as const;

/** Voiture vue de face, phares LED bleus. viewBox 400×220. */
export const carFrontArt = {
  viewBox: '0 0 400 220',
  glow: { cx: 200, cy: 196, rx: 170, ry: 16 },
  wheelL: 'M66 150 h44 v40 a8 8 0 0 1 -8 8 h-28 a8 8 0 0 1 -8 -8 z',
  wheelR: 'M290 150 h44 v40 a8 8 0 0 1 -8 8 h-28 a8 8 0 0 1 -8 -8 z',
  cabin: 'M118 78 L148 34 Q200 24 252 34 L282 78 Z',
  windshield: 'M132 76 L156 42 Q200 34 244 42 L268 76 Z',
  body: 'M52 128 Q54 86 112 76 L288 76 Q346 86 348 128 L350 166 Q350 178 338 178 L62 178 Q50 178 50 166 Z',
  hood: 'M112 80 Q200 70 288 80 L300 96 Q200 88 100 96 Z',
  lightL: 'M70 108 Q100 98 150 104 L146 116 Q104 114 74 120 Z',
  lightR: 'M330 108 Q300 98 250 104 L254 116 Q296 114 326 120 Z',
  drlL: 'M76 114 Q104 106 144 110',
  drlR: 'M324 114 Q296 106 256 110',
  grille: 'M164 112 h72 q6 0 6 6 v14 q0 6 -6 6 h-72 q-6 0 -6 -6 v-14 q0 -6 6 -6 z',
  intake: 'M120 150 h160 q6 0 6 6 v6 q0 6 -6 6 h-160 q-6 0 -6 -6 v-6 q0 -6 6 -6 z',
} as const;
