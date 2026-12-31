/**
 * Adornos de fiesta fuera de Hogarín (0.105, lienzo de UX 44.6):
 * - IC5: adornos repartidos por el fondo del icono de la app, en una capa por debajo del logo y
 *   sin tocarlo nunca (no lo tapan ni lo oscurecen);
 * - WG1 B: una franja fina arriba de los widgets, como una guirnalda.
 * Son SVG en texto, como la mascota, porque el widget no puede usar componentes.
 */

import type { Costume } from './festive';
import { INTL_DAY_IDS, INTL_DAYS, type IntlDayId } from './intlDays';

type Motif = (x: number, y: number, s: number, color: string) => string;

const r1 = (n: number) => Math.round(n * 10) / 10;

const sparkle: Motif = (x, y, s, c) =>
  `<path d="M${r1(x)} ${r1(y - s)} L${r1(x + s * 0.3)} ${r1(y - s * 0.3)} L${r1(x + s)} ${r1(y)} L${r1(x + s * 0.3)} ${r1(y + s * 0.3)} L${r1(x)} ${r1(y + s)} L${r1(x - s * 0.3)} ${r1(y + s * 0.3)} L${r1(x - s)} ${r1(y)} L${r1(x - s * 0.3)} ${r1(y - s * 0.3)} Z" fill="${c}"/>`;
const flake: Motif = (x, y, s, c) => {
  const k = s * 0.7;
  return `<path d="M${r1(x - s)} ${r1(y)} L${r1(x + s)} ${r1(y)} M${r1(x)} ${r1(y - s)} L${r1(x)} ${r1(y + s)} M${r1(x - k)} ${r1(y - k)} L${r1(x + k)} ${r1(y + k)} M${r1(x - k)} ${r1(y + k)} L${r1(x + k)} ${r1(y - k)}" stroke="${c}" stroke-width="${r1(Math.max(1.5, s * 0.22))}" stroke-linecap="round" fill="none"/>`;
};
const heart: Motif = (x, y, s, c) =>
  `<path d="M${r1(x)} ${r1(y + s * 0.9)} C${r1(x - s * 1.6)} ${r1(y + s * 0.1)} ${r1(x - s * 0.9)} ${r1(y - s * 1.1)} ${r1(x)} ${r1(y - s * 0.3)} C${r1(x + s * 0.9)} ${r1(y - s * 1.1)} ${r1(x + s * 1.6)} ${r1(y + s * 0.1)} ${r1(x)} ${r1(y + s * 0.9)} Z" fill="${c}"/>`;
const dot: Motif = (x, y, s, c) =>
  `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(s * 0.7)}" fill="${c}"/>`;
const confetti: Motif = (x, y, s, c) =>
  `<rect x="${r1(x - s * 0.6)}" y="${r1(y - s * 0.35)}" width="${r1(s * 1.2)}" height="${r1(s * 0.7)}" rx="${r1(s * 0.2)}" fill="${c}" transform="rotate(${Math.round((x * 7 + y * 3) % 90) - 45} ${r1(x)} ${r1(y)})"/>`;
const leaf: Motif = (x, y, s, c) =>
  `<ellipse cx="${r1(x)}" cy="${r1(y)}" rx="${r1(s)}" ry="${r1(s * 0.45)}" fill="${c}" transform="rotate(${Math.round((x * 5 + y) % 120) - 60} ${r1(x)} ${r1(y)})"/>`;
const flower: Motif = (x, y, s, c) =>
  [0, 72, 144, 216, 288]
    .map(
      (a) =>
        `<ellipse cx="${r1(x)}" cy="${r1(y - s * 0.55)}" rx="${r1(s * 0.4)}" ry="${r1(s * 0.58)}" fill="${c}" transform="rotate(${a} ${r1(x)} ${r1(y)})"/>`,
    )
    .join('') + `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(s * 0.28)}" fill="#F2D035"/>`;
const bat: Motif = (x, y, s, c) =>
  `<path d="M${r1(x - s)} ${r1(y)} q${r1(s * 0.5)} ${r1(-s * 0.6)} ${r1(s)} 0 q${r1(s * 0.5)} ${r1(-s * 0.6)} ${r1(s)} 0 q${r1(-s * 0.5)} ${r1(s * 0.25)} ${r1(-s)} ${r1(s * 0.6)} q${r1(-s * 0.5)} ${r1(-s * 0.35)} ${r1(-s)} ${r1(-s * 0.6)} Z" fill="${c}"/>`;
const ornament: Motif = (x, y, s, c) =>
  `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(s * 0.75)}" fill="${c}"/><rect x="${r1(x - s * 0.25)}" y="${r1(y - s)}" width="${r1(s * 0.5)}" height="${r1(s * 0.3)}" fill="#F2B632"/>`;
const egg: Motif = (x, y, s, c) =>
  `<ellipse cx="${r1(x)}" cy="${r1(y)}" rx="${r1(s * 0.6)}" ry="${r1(s * 0.8)}" fill="${c}"/>`;
const bulb: Motif = (x, y, s, c) =>
  `<ellipse cx="${r1(x)}" cy="${r1(y)}" rx="${r1(s * 0.5)}" ry="${r1(s * 0.72)}" fill="${c}"/>`;
const flame: Motif = (x, y, s, c) =>
  `<path d="M${r1(x)} ${r1(y + s * 0.8)} Q${r1(x - s * 0.7)} ${r1(y)} ${r1(x)} ${r1(y - s)} Q${r1(x + s * 0.7)} ${r1(y)} ${r1(x)} ${r1(y + s * 0.8)} Z" fill="${c}"/>`;
const lantern: Motif = (x, y, s, c) =>
  `<ellipse cx="${r1(x)}" cy="${r1(y)}" rx="${r1(s * 0.8)}" ry="${r1(s * 0.7)}" fill="${c}"/><rect x="${r1(x - s * 0.35)}" y="${r1(y - s * 0.85)}" width="${r1(s * 0.7)}" height="${r1(s * 0.25)}" fill="#F2B632"/><rect x="${r1(x - s * 0.35)}" y="${r1(y + s * 0.6)}" width="${r1(s * 0.7)}" height="${r1(s * 0.25)}" fill="#F2B632"/>`;

const GOLD = '#F2B632';
const RAINBOW = ['#E8504A', '#F28C0F', '#F2D035', '#3BAE7C', '#3F8FD8', '#8E44AD'];

/**
 * Días de reivindicación: sin adornos ni guirnalda, solo el color de la fecha (0.105). El icono
 * lleva su fondo liso y el widget, una línea de ese color.
 */
export const PLAIN_COSTUMES: ReadonlySet<Costume> = new Set<Costume>([
  'women',
  'earth',
  'pride',
  ...INTL_DAY_IDS,
]);
const PLAIN_LINE: Partial<Record<Costume, string[]>> = {
  women: ['#8E44AD'],
  earth: ['#2E9E5B', '#3F8FD8'],
  pride: RAINBOW,
  ...(Object.fromEntries(INTL_DAYS.map((d) => [d.id, [d.color]])) as Record<IntlDayId, string[]>),
};

/** Los adornos de cada fiesta: forma y colores, en el orden en que se reparten. */
const MOTIFS: Record<Costume, [Motif, string[]][]> = {
  christmas: [
    [flake, ['#FFFFFF']],
    [sparkle, [GOLD]],
    [ornament, ['#D7263D', '#3BAE7C']],
  ],
  newYear: [
    [confetti, [GOLD, '#F59ABF', '#5AA9E6']],
    [sparkle, [GOLD, '#FFFFFF']],
  ],
  kings: [
    [sparkle, [GOLD, '#FFFFFF']],
    [dot, ['#D7263D', '#5AA9E6', '#3BAE7C']],
  ],
  carnival: [
    [confetti, [GOLD, '#5AA9E6', '#3BAE7C', '#FFFFFF']],
    [dot, ['#F2D035']],
  ],
  valentine: [
    [heart, ['#F59ABF', '#FFFFFF', '#E8506E']],
    [sparkle, ['#FFD6E5']],
  ],
  halloween: [
    [bat, ['#2A1F3D']],
    [sparkle, ['#FFE29A', '#FFFFFF']],
    [dot, ['#3A2D52']],
  ],
  muertos: [
    [flower, ['#F28C0F', '#F7A21B']],
    [leaf, ['#F7A21B']],
  ],
  anniversary: [
    [confetti, [GOLD, '#F59ABF', '#FFFFFF']],
    [heart, ['#F59ABF']],
  ],
  women: [
    [flower, ['#C9A2E6', '#B57EDC']],
    [sparkle, [GOLD, '#E9D5F7']],
  ],
  earth: [
    [leaf, ['#6FCF97', '#3BAE7C']],
    [flower, ['#F2D035']],
    [dot, ['#9CCAF2']],
  ],
  pride: [
    [heart, RAINBOW],
    [sparkle, ['#FFFFFF']],
  ],
  easter: [
    [egg, ['#F59ABF', '#F2D035', '#9CCAF2', '#6FCF97']],
    [flower, ['#FFFFFF']],
  ],
  lantern: [
    [sparkle, [GOLD, '#FFF3C4']],
    [dot, ['#FFF3C4']],
  ],
  lights: [
    [bulb, ['#F2D035', '#E8504A', '#5AA9E6', '#6FCF97', '#F28C0F']],
    [sparkle, [GOLD]],
  ],
  diya: [
    [flame, [GOLD, '#F28C0F']],
    [sparkle, [GOLD]],
  ],
  holi: [[dot, ['#E8506E', '#3F8FD8', '#F2D035', '#3BAE7C', '#8E44AD', '#FFFFFF']]],
  lunarLantern: [
    [lantern, ['#D7263D']],
    [flower, ['#F59ABF']],
    [sparkle, ['#FFF3C4']],
  ],
  nowruz: [
    [leaf, ['#6FCF97', '#3BAE7C']],
    [flower, ['#F59ABF', '#C9A2E6']],
  ],
  // Días internacionales: sin adornos (PLAIN_COSTUMES).
  ...(Object.fromEntries(
    INTL_DAY_IDS.map((id): [IntlDayId, [Motif, string[]][]] => [id, []]),
  ) as Record<IntlDayId, [Motif, string[]][]>),
};

/** Números pseudoaleatorios fijos por fiesta: el icono sale siempre igual. */
function random(seed: number) {
  let t = seed >>> 0;
  return () => {
    t = (t + 0x6d2b79f5) >>> 0;
    let x = Math.imul(t ^ (t >>> 15), 1 | t);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}
const seedOf = (s: string) => [...s].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, 7);

/** Lo que se ve del icono adaptable (zona de 72 dp de 108), en el lienzo de 1024. */
const VISIBLE = { from: 171, to: 853 };

export type Placed = { x: number; y: number; s: number };
/** ¿Cabe un adorno de radio `r` en (x, y) sin tocar el logo ni el objeto? */
export type IsFree = (x: number, y: number, r: number) => boolean;

/**
 * Por defecto, la silueta de la casa del logo y el sitio del objeto de la fiesta (encima del
 * tejado y la chimenea) quedan libres. El script del icono usa en su lugar lo que de verdad se
 * dibuja (ver scripts/iconos-fiesta.mjs).
 */
export const roughlyFree: IsFree = (x, y, r) => {
  const m = r + 22;
  // Casa: tejado en pico (514, 348) y paredes de 315 a 713 hasta 759.
  if (x + m > 315 && x - m < 713 && y - m < 765) {
    const roof = 348 + Math.abs(x - 514) * 0.84;
    if (y + m > roof - 10) return false;
  }
  // Objetos de la fiesta: encima del tejado y de la chimenea.
  if (x + m > 380 && x - m < 760 && y + m > 190 && y - m < 470) return false;
  return true;
};

/**
 * Dónde van los adornos del icono: repartidos por todo el fondo, sin solaparse y sin tocar nunca
 * el logo ni el objeto, para que no los tapen ni los oscurezcan.
 */
export function iconDecorSpots(costume: Costume, free: IsFree = roughlyFree): Placed[] {
  const rnd = random(seedOf(costume));
  const spots: Placed[] = [];
  const step = 58;
  for (let y = VISIBLE.from + 16; y < VISIBLE.to; y += step) {
    for (let x = VISIBLE.from + 16; x < VISIBLE.to; x += step) {
      const s = 12 + rnd() * 14;
      const px = Math.round(x + (rnd() - 0.5) * 30);
      const py = Math.round(y + (rnd() - 0.5) * 30);
      if (!free(px, py, s)) continue;
      if (spots.some((o) => Math.hypot(o.x - px, o.y - py) < o.s + s + 12)) continue;
      spots.push({ x: px, y: py, s: Math.round(s) });
    }
  }
  return spots;
}

/** Los adornos del fondo del icono (IC5), en el lienzo de 1024, para ir debajo del logo. */
export function iconDecor(costume: Costume, free: IsFree = roughlyFree): string {
  if (PLAIN_COSTUMES.has(costume)) return '';
  const kinds = MOTIFS[costume];
  return iconDecorSpots(costume, free)
    .map(({ x, y, s }, i) => {
      const [motif, colors] = kinds[i % kinds.length];
      return motif(x, y, s, colors[Math.floor(i / kinds.length) % colors.length]);
    })
    .join('');
}

/** Alto de la franja de los widgets (dp). */
export const STRIP_HEIGHT = 14;

/** Franja festiva de los widgets (WG1 B): un cordel con los adornos de la fiesta colgando. */
const luminance = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return ((n >> 16) * 0.299 + ((n >> 8) & 255) * 0.587 + (n & 255) * 0.114) / 255;
};

export function widgetStripSvg(
  costume: Costume,
  width: number,
  string = '#8A9690',
  background = '#FFFFFF',
): string {
  const w = Math.max(40, Math.round(width));
  const h = STRIP_HEIGHT;
  const line = PLAIN_LINE[costume];
  if (line) {
    const seg = w / line.length;
    const bars = line
      .map(
        (c, i) =>
          `<rect x="${r1(i * seg)}" y="5.5" width="${r1(seg + (i < line.length - 1 ? 0.5 : 0))}" height="3" fill="${c}"/>`,
      )
      .join('');
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}"><clipPath id="r"><rect x="0" y="5.5" width="${w}" height="3" rx="1.5"/></clipPath><g clip-path="url(#r)">${bars}</g></svg>`;
  }
  const gap = 24;
  const n = Math.max(2, Math.floor(w / gap));
  const kinds = MOTIFS[costume];
  let out = `<path d="M0 2 Q${w / 2} 9 ${w} 2" stroke="${string}" stroke-width="1.2" fill="none"/>`;
  for (let i = 0; i < n; i++) {
    const x = gap / 2 + i * ((w - gap) / Math.max(1, n - 1));
    const t = x / w;
    const sag = 2 + 7 * 4 * t * (1 - t) * 0.5;
    const [motif, colors] = kinds[i % kinds.length];
    // Un adorno que se confunde con el fondo del widget (blanco en claro, murciélago en oscuro)
    // va en el color del cordel.
    const c = colors[Math.floor(i / kinds.length) % colors.length];
    const visible = Math.abs(luminance(c) - luminance(background)) >= 0.12;
    out += motif(x, sag + 5.5, 4.2, visible ? c : string);
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}">${out}</svg>`;
}
