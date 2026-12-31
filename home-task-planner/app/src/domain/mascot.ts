/**
 * Hogarín, la mascota (HU14.2), como SVG en texto: lo dibujan igual la app (`ui/Mascot`) y el
 * widget de la pantalla de inicio (0.38), que no puede usar componentes de react-native-svg.
 */

import type { Costume } from './festive';

/** Expresiones de Hogarín. */
export type Expression =
  | 'happy' // contenta: por defecto
  | 'celebrate' // celebrando: todo hecho, un logro
  | 'wink' // animando: guiño
  | 'worried' // preocupada: muchas vencidas
  | 'thinking' // pensativa: ayuda, listas vacías
  | 'surprised' // sorprendida: novedades
  | 'sleepy'; // dormida: vacaciones

export const EXPRESSIONS: Expression[] = [
  'happy',
  'celebrate',
  'wink',
  'worried',
  'thinking',
  'surprised',
  'sleepy',
];

/** Ajuste de este móvil: «off» la oculta en la app y en el widget. */
export const MASCOT_KEY = 'ui.mascot';

/** Colores de Hogarín (0.74, MS4): verde por defecto; cada móvil puede elegir otro. */
export type MascotColor = 'verde' | 'menta' | 'salvia' | 'cielo' | 'coral' | 'violeta';
export const MASCOT_COLORS: { key: MascotColor; label: string; swatch: string }[] = [
  { key: 'verde', label: 'Verde', swatch: '#3BAE7C' },
  { key: 'menta', label: 'Menta', swatch: '#5FCFB0' },
  { key: 'salvia', label: 'Salvia', swatch: '#8DB59A' },
  { key: 'cielo', label: 'Cielo', swatch: '#5AA9E6' },
  { key: 'coral', label: 'Coral', swatch: '#F27E6B' },
  { key: 'violeta', label: 'Violeta', swatch: '#8A5CC2' },
];
/** Ajuste de este móvil con el color (vacío: verde). */
export const MASCOT_COLOR_KEY = 'ui.mascotColor';

export function parseMascotColor(value: string | null | undefined): MascotColor {
  return MASCOT_COLORS.some((c) => c.key === value) ? (value as MascotColor) : 'verde';
}

/** Cuerpo, tejado y brazos, brillo (sin usar) y contorno. */
export const PALETTE: Record<MascotColor, { body: string; roof: string; deep: string }> = {
  verde: { body: '#3BAE7C', roof: '#24845A', deep: '#1E5E42' },
  menta: { body: '#5FCFB0', roof: '#2FA386', deep: '#1F7A63' },
  salvia: { body: '#8DB59A', roof: '#5E8C6E', deep: '#46705A' },
  cielo: { body: '#5AA9E6', roof: '#2F7FC0', deep: '#1F5A8E' },
  coral: { body: '#F27E6B', roof: '#CF5A48', deep: '#9B3B2D' },
  violeta: { body: '#8A5CC2', roof: '#5E3A94', deep: '#43286E' },
};

/** Objeto de la pose de tarea (0.74, MS5): sale al celebrar, según la última tarea hecha. */
export type MascotProp = 'broom' | 'wateringCan' | 'chefHat' | 'gloves' | 'basket';

const FACE = '#FFFFFF';
const INK = '#1C2321';
const CHEEK = '#F59A9A';
/** Contorno (0.74, estilo «híbrido»): verde oscuro; más grueso en tamaños pequeños (MS2). */
const OUTLINE = 5;

/** Grosor del contorno (en el lienzo de 200) para dibujarla a `size` px. */
export function outlineFor(size: number): number {
  return size <= 48 ? 8 : OUTLINE;
}

/*
 * Desde la 0.74 (logo L3 y mascota M3 «híbrida»): cuerpo plano con tejado, chimenea, brazos y
 * patitas, ojos blancos clásicos y contorno oscuro del mismo color. Se dibuja en un lienzo de
 * 200 × 200 y se reduce a la mitad, para que el resto (lienzos, centro visual) siga en 100 × 100.
 */
const BODY_PATH = 'M100 22 L176 86 L176 170 Q176 186 160 186 L40 186 Q24 186 24 170 L24 86 Z';
const ROOF_PATH = 'M100 14 L188 88 L174 100 L100 38 L26 100 L12 88 Z';

type Arms = 'down' | 'wave' | 'up' | 'chin';
const ARMS: Record<Arms, [string, string]> = {
  down: ['M30 122 Q8 136 14 160', 'M170 122 Q192 136 186 160'],
  wave: ['M30 122 Q8 136 14 160', 'M170 118 Q196 100 190 72'],
  up: ['M30 118 Q4 100 10 70', 'M170 118 Q196 100 190 70'],
  chin: ['M30 122 Q8 136 14 160', 'M170 122 Q166 158 142 160'],
};
const POSE: Record<Expression, Arms> = {
  happy: 'wave',
  celebrate: 'up',
  wink: 'wave',
  thinking: 'chin',
  worried: 'down',
  surprised: 'up',
  sleepy: 'down',
};
/** Con un objeto, los brazos lo sujetan. */
const PROP_ARMS: Record<MascotProp, Arms> = {
  broom: 'wave',
  wateringCan: 'down',
  chefHat: 'wave',
  gloves: 'wave',
  basket: 'down',
};

const stroke = (d: string, width: number, color: string) =>
  `<path d="${d}" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`;

/** El ✓ del logo como boca (0.74: más pequeño, sin tocar los ojos). */
export const MOUTH_CHECK = 'M88 144 L96 152 L112 136';
const EYE_Y = 106;
const EYE_R = 22;
const MOUTH_Y = 146;

type Eye = 'open' | 'closed' | 'sleep' | 'up' | 'down' | 'big';

function eye(cx: number, kind: Eye, deep: string): string {
  if (kind === 'closed')
    return stroke(`M${cx - 16} ${EYE_Y + 4} Q${cx} ${EYE_Y - 16} ${cx + 16} ${EYE_Y + 4}`, 7, INK);
  if (kind === 'sleep')
    return stroke(`M${cx - 16} ${EYE_Y} Q${cx} ${EYE_Y + 11} ${cx + 16} ${EYE_Y}`, 7, INK);
  const [r, pr, dx, dy] = {
    open: [EYE_R, 11, 3, 2],
    up: [EYE_R, 10, -5, -8],
    down: [EYE_R, 10, 0, 6],
    big: [25, 7, 0, 0],
  }[kind];
  return (
    `<circle cx="${cx}" cy="${EYE_Y}" r="${r}" fill="${FACE}" stroke="${deep}" stroke-width="4"/>` +
    `<circle cx="${cx + dx}" cy="${EYE_Y + dy}" r="${pr}" fill="${INK}"/>` +
    `<circle cx="${cx + dx + 4}" cy="${EYE_Y + dy - 4}" r="${Math.max(2.5, pr * 0.32)}" fill="${FACE}"/>`
  );
}

const EYES: Record<Expression, [Eye, Eye]> = {
  happy: ['open', 'open'],
  celebrate: ['closed', 'closed'],
  wink: ['open', 'closed'],
  thinking: ['up', 'up'],
  worried: ['down', 'down'],
  surprised: ['big', 'big'],
  sleepy: ['sleep', 'sleep'],
};

const my = MOUTH_Y;
const MOUTHS: Partial<Record<Expression, string>> = {
  celebrate:
    `<path d="M80 ${my - 6} L120 ${my - 6} Q120 ${my + 18} 100 ${my + 18} Q80 ${my + 18} 80 ${my - 6} Z" fill="${INK}"/>` +
    `<path d="M89 ${my + 9} Q100 ${my + 3} 111 ${my + 9} Q100 ${my + 16} 89 ${my + 9} Z" fill="#F26D6D"/>`,
  surprised: `<ellipse cx="100" cy="${my + 2}" rx="10" ry="13" fill="${INK}"/>`,
  worried: stroke(
    `M82 ${my + 4} Q91 ${my - 6} 100 ${my + 4} Q109 ${my + 14} 118 ${my + 4}`,
    6,
    INK,
  ),
  thinking: stroke(`M88 ${my + 4} L112 ${my - 2}`, 7, INK),
  sleepy: stroke(`M92 ${my} Q100 ${my + 6} 108 ${my}`, 6, INK),
};

/** Lo que va fuera de la casa (confeti, burbujas, «z»): no cabe dentro de un círculo. */
const EXTRAS: Partial<Record<Expression, string>> = {
  celebrate:
    '<rect x="6" y="10" width="10" height="6" rx="2" fill="#F2B632" transform="rotate(20 11 13)"/>' +
    '<rect x="186" y="6" width="10" height="6" rx="2" fill="#E07A4F" transform="rotate(-25 191 9)"/>' +
    '<circle cx="16" cy="44" r="4" fill="#3F8FD8"/><circle cx="190" cy="40" r="4" fill="#8E7BD8"/>',
  thinking:
    '<circle cx="168" cy="40" r="5" fill="#B6C0BA"/><circle cx="184" cy="22" r="8" fill="#B6C0BA"/>',
  // Las «z» como trazos: el widget no tiene fuentes para texto dentro del SVG.
  sleepy:
    stroke('M164 22 L178 22 L164 38 L178 38', 4.5, '#6B7671') +
    stroke('M184 6 L194 6 L184 18 L194 18', 3.5, '#6B7671'),
  surprised: stroke('M30 30 L40 42 M170 30 L160 42', 4, INK),
};

function face(expression: Expression, blink: boolean, deep: string): string {
  const [l, r] = EYES[expression];
  const shut = (k: Eye): Eye => (blink && k !== 'closed' && k !== 'sleep' ? 'sleep' : k);
  let out = eye(68, shut(l), deep) + eye(132, shut(r), deep);
  if (expression === 'worried')
    out +=
      stroke('M50 80 L80 72 M150 80 L120 72', 7, INK) +
      '<path d="M160 118 Q154 130 160 134 Q166 130 160 118 Z" fill="#8FC7F0"/>';
  if (expression === 'thinking') out += stroke('M118 78 Q132 70 148 76', 6, INK);
  if (expression !== 'surprised' && expression !== 'worried')
    out +=
      `<ellipse cx="42" cy="134" rx="10" ry="6" fill="${CHEEK}" opacity="0.85"/>` +
      `<ellipse cx="158" cy="134" rx="10" ry="6" fill="${CHEEK}" opacity="0.85"/>`;
  out += MOUTHS[expression] ?? stroke(MOUTH_CHECK, 8, INK);
  return out;
}

function heart(cx: number, cy: number, size: number, color: string): string {
  const k = (n: number) => Math.round(n * 10) / 10;
  return (
    `<path d="M${k(cx)} ${k(cy + size * 0.9)} ` +
    `C${k(cx - size * 1.6)} ${k(cy + size * 0.1)} ${k(cx - size * 0.9)} ${k(cy - size * 1.1)} ${k(cx)} ${k(cy - size * 0.3)} ` +
    `C${k(cx + size * 0.9)} ${k(cy - size * 1.1)} ${k(cx + size * 1.6)} ${k(cy + size * 0.1)} ${k(cx)} ${k(cy + size * 0.9)} Z" fill="${color}"/>`
  );
}

const GOLD = '#F2B632';

/** Agranda un objeto alrededor de un punto (los de la mano, 0.101). */
const big = (svg: string, x: number, y: number, k = 1.4) =>
  `<g transform="translate(${x} ${y}) scale(${k}) translate(${-x} ${-y})">${svg}</g>`;

/** Destello de cuatro puntas (ambiente de los disfraces, 0.105). */
const sparkle = (x: number, y: number, r: number, color = GOLD) =>
  `<path d="M${x} ${y - r} L${x + r * 0.3} ${y - r * 0.3} L${x + r} ${y} L${x + r * 0.3} ${y + r * 0.3} L${x} ${y + r} L${x - r * 0.3} ${y + r * 0.3} L${x - r} ${y} L${x - r * 0.3} ${y - r * 0.3} Z" fill="${color}"/>`;
/** Copo de nieve. */
const flake = (x: number, y: number, r: number) =>
  stroke(
    `M${x - r} ${y} L${x + r} ${y} M${x} ${y - r} L${x} ${y + r} M${x - r * 0.7} ${y - r * 0.7} L${x + r * 0.7} ${y + r * 0.7} M${x - r * 0.7} ${y + r * 0.7} L${x + r * 0.7} ${y - r * 0.7}`,
    3,
    FACE,
  );
/** Corazón con borde, para que se lea sobre cualquier color. */
const bigHeart = (x: number, y: number, size: number, color: string) =>
  heart(x, y, size, color).replace('/>', ' stroke="#9E2443" stroke-width="3"/>');
/** Farolillo redondo (Año Nuevo lunar). */
const roundLantern = (x: number, y: number, k: number) =>
  big(
    stroke(`M${x} ${y - 26} L${x} ${y - 16}`, 3, INK) +
      `<rect x="${x - 9}" y="${y - 17}" width="18" height="5" rx="2" fill="${GOLD}"/>` +
      `<ellipse cx="${x}" cy="${y + 2}" rx="20" ry="18" fill="#D7263D" stroke="#A51D2F" stroke-width="3"/>` +
      stroke(
        `M${x} ${y - 16} L${x} ${y + 20} M${x - 12} ${y - 9} Q${x - 18} ${y + 2} ${x - 12} ${y + 13} M${x + 12} ${y - 9} Q${x + 18} ${y + 2} ${x + 12} ${y + 13}`,
        2,
        '#A51D2F',
      ) +
      `<rect x="${x - 9}" y="${y + 18}" width="18" height="5" rx="2" fill="${GOLD}"/>` +
      stroke(`M${x} ${y + 23} L${x} ${y + 34}`, 3, GOLD),
    x,
    y,
    k,
  );
const confetti = (items: [number, number, string][]) =>
  items
    .map(
      ([x, y, c], i) =>
        `<rect x="${x - 5}" y="${y - 3}" width="10" height="6" rx="2" fill="${c}" transform="rotate(${i % 2 ? -25 : 20} ${x} ${y})"/>`,
    )
    .join('');

/**
 * Disfraces de fiesta (0.47; redibujados en la 0.74 y en la 0.105, lienzo de UX 44). En el
 * lienzo de 200:
 * - `under` va entre la casa y la cara (antifaz, manchas de color);
 * - `over`, encima de todo: el objeto de la fiesta, grande y siempre arriba (sobre el tejado o la
 *   chimenea), fuera del brazo que saluda (DF1 A, DF2 A);
 * - `ambient`, un toque de ambiente alrededor (DF3 B). El icono de la app no lo lleva.
 * Regla de la 0.101 (SB5.3): objetos festivos, nunca prendas ni símbolos sagrados.
 */
type CostumeLayers = { under?: string; over?: string; ambient?: string };
const COSTUME_LAYERS: Record<Costume, CostumeLayers> = {
  christmas: {
    over:
      '<path d="M46 40 Q70 -30 128 -26 Q166 -22 178 6 L156 14 Q140 -4 120 0 Q92 6 154 40 Z" fill="#D7263D" stroke="#9E1B2C" stroke-width="4" stroke-linejoin="round"/>' +
      stroke('M40 40 Q100 20 160 40', 18, FACE) +
      `<circle cx="178" cy="10" r="13" fill="${FACE}"/>`,
    ambient: flake(14, 34, 8) + flake(196, 44, 6) + flake(24, -12, 6),
  },
  newYear: {
    over:
      `<path d="M74 24 L126 24 L100 -42 Z" fill="${GOLD}" stroke="#C98F12" stroke-width="4" stroke-linejoin="round"/>` +
      stroke('M84 0 L116 0 M90 -16 L110 -16', 5, '#8E7BD8') +
      '<circle cx="100" cy="-44" r="9" fill="#E8504A"/>',
    ambient:
      stroke('M4 40 q9 -10 18 0 t18 0', 4, '#3F8FD8') +
      stroke('M160 4 q9 -10 18 0 t18 0', 4, '#F27E6B') +
      confetti([
        [30, 6, '#3BAE7C'],
        [176, 40, GOLD],
      ]),
  },
  kings: {
    over:
      `<path d="M62 24 L70 -18 L88 6 L100 -30 L112 6 L130 -18 L138 24 Z" fill="${GOLD}" stroke="#C98F12" stroke-width="4" stroke-linejoin="round"/>` +
      '<circle cx="100" cy="10" r="6" fill="#D7263D"/><circle cx="78" cy="14" r="5" fill="#3F8FD8"/><circle cx="122" cy="14" r="5" fill="#3BAE7C"/>' +
      '<circle cx="70" cy="-20" r="4" fill="#C98F12"/><circle cx="100" cy="-32" r="4" fill="#C98F12"/><circle cx="130" cy="-20" r="4" fill="#C98F12"/>',
    ambient: sparkle(22, 20, 10) + sparkle(184, 30, 8) + sparkle(36, -14, 6),
  },
  carnival: {
    under:
      '<path d="M30 100 Q66 74 100 92 Q134 74 170 100 Q168 136 132 132 Q112 130 100 118 Q88 130 68 132 Q32 136 30 100 Z" fill="#8E44AD"/>',
    over:
      '<path d="M66 18 Q100 -34 134 18 Z" fill="#F2D035" stroke="#C9A812" stroke-width="4" stroke-linejoin="round"/>' +
      stroke('M100 -8 Q94 -30 106 -46', 5, '#E8504A') +
      stroke('M88 2 Q76 -18 70 -34', 4, '#3F8FD8') +
      stroke('M112 2 Q124 -18 132 -32', 4, '#3BAE7C'),
    ambient:
      confetti([
        [14, 30, '#E8504A'],
        [190, 40, '#3F8FD8'],
        [30, -6, GOLD],
        [172, 0, '#3BAE7C'],
      ]) + stroke('M0 70 q8 -10 16 0 t16 0', 4, '#F27E6B'),
  },
  valentine: {
    over: bigHeart(100, -6, 22, '#E8506E') + bigHeart(150, -24, 10, '#F59ABF'),
    ambient: bigHeart(20, 40, 9, '#F59ABF') + bigHeart(194, 34, 7, '#E8506E'),
  },
  halloween: {
    over:
      '<path d="M62 22 L142 22 L122 -12 L132 -50 L96 -20 Z" fill="#3A2D52" stroke="#1E1730" stroke-width="4" stroke-linejoin="round"/>' +
      '<ellipse cx="100" cy="24" rx="70" ry="11" fill="#3A2D52" stroke="#1E1730" stroke-width="4"/>' +
      '<rect x="74" y="6" width="56" height="10" fill="#F28C0F"/>' +
      `<rect x="96" y="4" width="12" height="14" rx="2" fill="none" stroke="${GOLD}" stroke-width="3"/>`,
    ambient:
      '<ellipse cx="6" cy="186" rx="20" ry="16" fill="#F28C0F" stroke="#B8600A" stroke-width="3"/>' +
      stroke('M6 170 L8 162', 4, '#3B7A3B') +
      '<path d="M-2 182 L2 178 L6 182 M10 182 L14 178 L18 182" stroke="#3A2D52" stroke-width="3" fill="none"/>' +
      '<path d="M164 -10 q8 -10 16 0 q8 -10 16 0 q-8 4 -16 10 q-8 -6 -16 -10 Z" fill="#3A2D52"/>',
  },
  muertos: {
    over: [56, 78, 100, 122, 144]
      .map((x, i) => {
        const y = i % 2 ? 0 : 12;
        const c = i % 2 ? '#F7A21B' : '#F28C0F';
        return (
          `<circle cx="${x}" cy="${y}" r="15" fill="${c}" stroke="#C2600A" stroke-width="3"/>` +
          `<circle cx="${x}" cy="${y}" r="5" fill="#C2600A"/>`
        );
      })
      .join(''),
    ambient:
      '<ellipse cx="16" cy="40" rx="6" ry="4" fill="#F7A21B" transform="rotate(30 16 40)"/>' +
      '<ellipse cx="190" cy="34" rx="6" ry="4" fill="#F28C0F" transform="rotate(-30 190 34)"/>' +
      '<ellipse cx="30" cy="-10" rx="5" ry="3.5" fill="#F28C0F" transform="rotate(10 30 -10)"/>',
  },
  anniversary: {
    over:
      '<rect x="114" y="-4" width="58" height="34" rx="6" fill="#F59ABF" stroke="#D9668F" stroke-width="4"/>' +
      `<path d="M114 4 Q122 12 129 4 Q136 12 143 4 Q150 12 157 4 Q164 12 172 4 L172 2 Q172 -4 166 -4 L120 -4 Q114 -4 114 2 Z" fill="${FACE}"/>` +
      '<rect x="140" y="-30" width="6" height="26" rx="2" fill="#3F8FD8"/>' +
      `<path d="M143 -32 Q134 -42 143 -54 Q152 -42 143 -32 Z" fill="${GOLD}"/>`,
    ambient: confetti([
      [20, 30, '#3F8FD8'],
      [190, 46, '#F59ABF'],
      [44, -8, GOLD],
    ]),
  },
  women: {
    over:
      stroke('M143 -4 L126 34 M143 -4 L160 34', 9, '#8E44AD') +
      '<path d="M143 -4 Q112 -34 106 -12 Q104 10 143 -4 Z" fill="#B57EDC" stroke="#6C2E96" stroke-width="4" stroke-linejoin="round"/>' +
      '<path d="M143 -4 Q174 -34 180 -12 Q182 10 143 -4 Z" fill="#B57EDC" stroke="#6C2E96" stroke-width="4" stroke-linejoin="round"/>' +
      '<circle cx="143" cy="-4" r="9" fill="#8E44AD" stroke="#6C2E96" stroke-width="3"/>',
    ambient:
      sparkle(26, 22, 9, '#B57EDC') + sparkle(196, 50, 7, '#B57EDC') + sparkle(60, -16, 6, GOLD),
  },
  earth: {
    over:
      '<path d="M143 22 Q118 -18 146 -42 Q172 -8 143 22 Z" fill="#3BAE7C" stroke="#1E7A52" stroke-width="3"/>' +
      stroke('M143 22 Q146 -6 150 -34', 3, '#1E7A52') +
      '<path d="M145 18 Q170 -6 192 2 Q180 30 145 18 Z" fill="#6FCF97" stroke="#1E7A52" stroke-width="3"/>',
    ambient:
      '<circle cx="6" cy="184" r="18" fill="#5AA9E6" stroke="#1F5A8E" stroke-width="3"/>' +
      '<path d="M-6 176 Q2 170 8 178 Q16 174 16 184 Q8 192 0 188 Z" fill="#3BAE7C"/>' +
      sparkle(26, 24, 7, '#6FCF97'),
  },
  pride: {
    over:
      stroke('M143 22 L143 -50', 5, '#8A5A2B') +
      ['#E8504A', '#F28C0F', '#F2D035', '#3BAE7C', '#3F8FD8', '#8E44AD']
        .map((c, i) => `<rect x="146" y="${-48 + i * 8}" width="48" height="8" fill="${c}"/>`)
        .join('') +
      `<circle cx="143" cy="-52" r="5" fill="${GOLD}"/>`,
    ambient: ['#E8504A', '#F2D035', '#3F8FD8']
      .map((c, i) => sparkle([22, 44, 6][i], [26, -10, 64][i], [8, 6, 6][i], c))
      .join(''),
  },
  easter: {
    over:
      '<ellipse cx="100" cy="-8" rx="24" ry="31" fill="#9CCAF2" stroke="#3F8FD8" stroke-width="4"/>' +
      stroke('M78 -14 q8 -8 16 0 t16 0 t12 0', 4, '#F59ABF') +
      stroke('M78 2 q7 6 14 0 t14 0 t14 0', 4, GOLD) +
      '<circle cx="92" cy="-26" r="3" fill="#3BAE7C"/><circle cx="108" cy="-26" r="3" fill="#3BAE7C"/>',
    ambient:
      '<ellipse cx="8" cy="186" rx="11" ry="14" fill="#F59ABF" stroke="#D9668F" stroke-width="3"/>' +
      '<ellipse cx="192" cy="40" rx="8" ry="10" fill="#F2D035" stroke="#C9A812" stroke-width="3"/>' +
      sparkle(24, 30, 7, '#9CCAF2'),
  },
  lantern: {
    over: big(
      stroke('M143 -40 L143 -26', 3, INK) +
        `<path d="M131 -24 L155 -24 L160 12 L126 12 Z" fill="${GOLD}" stroke="#C98F12" stroke-width="3" stroke-linejoin="round"/>` +
        '<rect x="136" y="-17" width="14" height="22" rx="3" fill="#FFF3C4"/>' +
        `<path d="M128 12 L158 12 L151 21 L135 21 Z" fill="#C98F12"/>`,
      143,
      -2,
      1.35,
    ),
    ambient: sparkle(26, 20, 8) + sparkle(194, 30, 7) + sparkle(50, -18, 5),
  },
  lights: {
    over:
      stroke('M16 60 Q100 -40 184 60', 4, '#3F6A4F') +
      [
        [34, 38, '#F2D035'],
        [60, 18, '#E8504A'],
        [86, 8, '#3F8FD8'],
        [114, 8, '#3BAE7C'],
        [140, 18, '#F28C0F'],
        [166, 38, '#8E7BD8'],
      ]
        .map(
          ([x, y, c]) =>
            `<rect x="${Number(x) - 4}" y="${y}" width="8" height="6" rx="1" fill="#3F6A4F"/>` +
            `<ellipse cx="${x}" cy="${Number(y) + 15}" rx="8" ry="11" fill="${c}"/>`,
        )
        .join(''),
    ambient: sparkle(16, 16, 7) + sparkle(190, 20, 7) + sparkle(100, -26, 6),
  },
  diya: {
    over: big(
      '<path d="M122 10 Q143 36 164 10 Z" fill="#C2600A" stroke="#8A4208" stroke-width="3" stroke-linejoin="round"/>' +
        `<path d="M143 6 Q133 -10 143 -26 Q153 -10 143 6 Z" fill="${GOLD}"/>` +
        '<path d="M143 4 Q138 -6 143 -14 Q148 -6 143 4 Z" fill="#F28C0F"/>',
      143,
      10,
      1.5,
    ),
    ambient: sparkle(24, 24, 8) + sparkle(194, 46, 7) + sparkle(70, -14, 6),
  },
  holi: {
    under:
      '<circle cx="60" cy="140" r="14" fill="#E8506E" opacity="0.85"/>' +
      '<circle cx="146" cy="134" r="12" fill="#3F8FD8" opacity="0.85"/>' +
      '<circle cx="118" cy="168" r="10" fill="#F2D035" opacity="0.9"/>',
    over:
      '<circle cx="70" cy="-4" r="16" fill="#8E44AD" opacity="0.85"/>' +
      '<circle cx="100" cy="-20" r="19" fill="#E8506E" opacity="0.85"/>' +
      '<circle cx="132" cy="-6" r="15" fill="#F2D035" opacity="0.9"/>' +
      '<circle cx="114" cy="-40" r="9" fill="#3F8FD8" opacity="0.85"/>' +
      '<circle cx="82" cy="-34" r="7" fill="#3BAE7C" opacity="0.85"/>',
    ambient:
      '<circle cx="18" cy="58" r="8" fill="#3BAE7C" opacity="0.85"/>' +
      '<circle cx="194" cy="40" r="8" fill="#F28C0F" opacity="0.85"/>' +
      '<circle cx="24" cy="18" r="6" fill="#E8506E" opacity="0.8"/>',
  },
  lunarLantern: {
    over: roundLantern(143, -14, 1.35),
    ambient: roundLantern(22, 34, 0.85) + sparkle(194, 34, 8) + sparkle(60, -20, 6),
  },
  nowruz: {
    over:
      '<path d="M118 6 L168 6 L162 28 L124 28 Z" fill="#C98F4A" stroke="#8A5A2B" stroke-width="3" stroke-linejoin="round"/>' +
      [124, 132, 141, 150, 159]
        .map((x, i) =>
          stroke(
            `M${x + 2} 6 L${x + (i - 2) * 3} ${-34 + (i % 2) * 12}`,
            4,
            i % 2 ? '#6FCF97' : '#3BAE7C',
          ),
        )
        .join('') +
      stroke('M120 14 L166 14', 3, '#E8504A'),
    ambient:
      '<ellipse cx="22" cy="30" rx="8" ry="4" fill="#6FCF97" transform="rotate(-30 22 30)"/>' +
      '<ellipse cx="192" cy="44" rx="7" ry="3.5" fill="#3BAE7C" transform="rotate(30 192 44)"/>' +
      sparkle(56, -14, 6),
  },
};

/**
 * Colores del fondo del icono de la app en cada fiesta (0.105, DF4 B): degradado de arriba a la
 * izquierda a abajo a la derecha. El logo blanco y el objeto van encima.
 */
export const COSTUME_ICON_BACKGROUND: Record<Costume, [string, string]> = {
  christmas: ['#2B4C7E', '#152844'],
  newYear: ['#3A2F6B', '#1C1640'],
  kings: ['#5B3A94', '#33205C'],
  carnival: ['#E0457B', '#8E44AD'],
  valentine: ['#9E2B54', '#5E1733'],
  halloween: ['#4B3A6B', '#241B36'],
  muertos: ['#B5179E', '#6A0F5C'],
  anniversary: ['#3F8FD8', '#1F5A8E'],
  women: ['#5B2470', '#35123F'],
  earth: ['#2F7FC0', '#1E5E42'],
  pride: ['#2D2A4A', '#151327'],
  easter: ['#3F8FD8', '#24609E'],
  lantern: ['#1F3A5F', '#0F1F36'],
  lights: ['#2B2350', '#141029'],
  diya: ['#7A1F5C', '#3E0F30'],
  holi: ['#F28C0F', '#8E44AD'],
  lunarLantern: ['#E8A317', '#B86E0A'],
  nowruz: ['#2BA3A0', '#17706E'],
};

/** Las capas de un disfraz, para los iconos de fiesta de la app (scripts/iconos-fiesta.mjs). */
export function costumeLayers(costume: Costume): CostumeLayers {
  return COSTUME_LAYERS[costume];
}

const PROPS: Record<MascotProp, string> = {
  broom:
    stroke('M196 30 L178 166', 7, '#8A5A2B') +
    `<path d="M162 162 L196 168 L190 192 L154 186 Z" fill="${GOLD}" stroke="#C98F12" stroke-width="3" stroke-linejoin="round"/>`,
  wateringCan:
    '<path d="M168 150 L200 150 L197 182 L171 182 Z" fill="#5AA9E6" stroke="#2F7FC0" stroke-width="3" stroke-linejoin="round"/>' +
    stroke('M200 158 L212 140', 6, '#5AA9E6') +
    stroke('M168 156 Q156 160 162 174', 5, '#5AA9E6'),
  chefHat:
    [
      '<circle cx="86" cy="-4" r="12"',
      '<circle cx="114" cy="-4" r="12"',
      '<circle cx="100" cy="-10" r="14"',
      '<rect x="80" y="0" width="40" height="18" rx="4"',
    ]
      .map((e) => `${e} fill="${FACE}" stroke="#D9D4C8" stroke-width="2"/>`)
      .join('') +
    stroke('M190 72 L202 30', 5, '#C98F4A') +
    '<ellipse cx="204" cy="22" rx="7" ry="10" fill="#C98F4A"/>',
  gloves:
    '<circle cx="190" cy="70" r="12" fill="#F2D035" stroke="#C9A812" stroke-width="3"/>' +
    '<circle cx="14" cy="160" r="12" fill="#F2D035" stroke="#C9A812" stroke-width="3"/>' +
    '<circle cx="200" cy="44" r="7" fill="#FFFFFF" stroke="#9CCAF2" stroke-width="2"/>' +
    '<circle cx="186" cy="34" r="5" fill="#FFFFFF" stroke="#9CCAF2" stroke-width="2"/>',
  basket:
    '<path d="M150 150 L206 150 L198 186 L158 186 Z" fill="#E0A15A" stroke="#B07A3A" stroke-width="3" stroke-linejoin="round"/>' +
    stroke('M160 150 Q178 128 196 150', 4, '#B07A3A') +
    '<path d="M160 162 L196 162 M162 174 L194 174" stroke="#B07A3A" stroke-width="3"/>',
};

/** El cuerpo: patitas, chimenea, casa con contorno, zócalo, tejado y brazos. */
function body(color: MascotColor, arms: Arms, o: number): string {
  const { body: b, roof, deep } = PALETTE[color];
  const arm = (d: string) => stroke(d, 18 + o * 2, deep) + stroke(d, 18, roof);
  return (
    `<ellipse cx="68" cy="190" rx="18" ry="9" fill="${deep}"/>` +
    `<ellipse cx="132" cy="190" rx="18" ry="9" fill="${deep}"/>` +
    `<rect x="132" y="22" width="22" height="40" rx="4" fill="${roof}" stroke="${deep}" stroke-width="${o}" stroke-linejoin="round"/>` +
    `<path d="${BODY_PATH}" fill="${deep}" stroke="${deep}" stroke-width="${10 + o * 2}" stroke-linejoin="round"/>` +
    `<path d="${BODY_PATH}" fill="${b}" stroke="${b}" stroke-width="10" stroke-linejoin="round"/>` +
    `<path d="M19 152 L181 152 L181 171 Q181 191 161 191 L39 191 Q19 191 19 171 Z" fill="${roof}" opacity="0.3"/>` +
    `<path d="${ROOF_PATH}" fill="${roof}" stroke="${deep}" stroke-width="${8 + o}" stroke-linejoin="round"/>` +
    `<path d="${ROOF_PATH}" fill="${roof}" stroke="${roof}" stroke-width="2" stroke-linejoin="round"/>` +
    arm(ARMS[arms][0]) +
    arm(ARMS[arms][1])
  );
}

/**
 * Centro visual de Hogarín (centroide de su silueta con brazos y patitas, en el lienzo de 100) y
 * distancia desde él hasta el punto más lejano. Medido en la 0.74 rasterizando el dibujo.
 */
export const HOUSE_CENTER = { x: 50.5, y: 57.5 } as const;
export const HOUSE_RADIUS = 60;

/** Medio lado del cuadrado que contiene todo el dibujo (con brazos) desde su centro visual. */
const HALF_EXTENT = 56;

const r1 = (n: number) => Math.round(n * 10) / 10;
const square = (half: number) =>
  `${r1(HOUSE_CENTER.x - half)} ${r1(HOUSE_CENTER.y - half)} ${r1(half * 2)} ${r1(half * 2)}`;

/**
 * Lienzo para meterla en un círculo (botón de Hoy): centrada en su centro visual y sin tocar el
 * borde, con `margin` del radio libre.
 */
export function framedViewBox(margin = 1 / 12, costume = false): string {
  // Con disfraz, más sitio arriba para que el objeto de la fiesta no se corte (0.105).
  if (costume) return square(HOUSE_CENTER.y + 27);
  return square(HOUSE_RADIUS * (1 + margin));
}

/** Lo que agranda el lienzo: un objeto en la mano (`true`) o un disfraz. */
export type CanvasExtra = boolean | 'costume';

/**
 * Lienzo normal: también centrada en su centro visual, con un pequeño margen (caben el confeti y
 * las «z»: todas las caras salen al mismo tamaño). Con objeto, algo más grande; con disfraz, más
 * aún, para que quepa el objeto grande de la fiesta (0.105, DF2 A).
 */
export function plainViewBox(margin = 0.08, extra: CanvasExtra = false): string {
  if (extra === 'costume') return square(HOUSE_CENTER.y + 26);
  return square(extra ? HOUSE_CENTER.y + 16 : HALF_EXTENT * (1 + margin));
}

/**
 * Dónde cae un punto del dibujo (en su espacio de 200 × 200) dentro del lienzo normal, de 0 a 1
 * (0.76): para poner encima lo que se anima aparte, como las zetas o el humo de la chimenea.
 */
export function mascotPoint(
  x: number,
  y: number,
  extra: CanvasExtra = false,
): { x: number; y: number } {
  const [x0, y0, size] = plainViewBox(undefined, extra).split(' ').map(Number);
  return { x: (x / 2 - x0) / size, y: (y / 2 - y0) / size };
}

/** Lo alto de la chimenea, de donde sale el humo (espacio de 200 × 200). */
export const CHIMNEY_TOP = { x: 143, y: 22 };

export type MascotOptions = {
  color?: MascotColor;
  prop?: MascotProp | null;
  /** Grosor del contorno: ver {@link outlineFor}. */
  outline?: number;
  /**
   * Con `false`, sin lo que sale por fuera (zetas, burbujas, confeti): la app los dibuja aparte
   * para animarlos (0.76). El lienzo no cambia.
   */
  extras?: boolean;
};

function drawing(
  expression: Expression,
  blink: boolean,
  framed: boolean,
  costume: Costume | null,
  { color = 'verde', prop = null, outline = OUTLINE, extras = true }: MascotOptions,
): string {
  const layer: CostumeLayers = costume ? COSTUME_LAYERS[costume] : {};
  const arms = prop ? PROP_ARMS[prop] : POSE[expression];
  return (
    '<g transform="scale(0.5)">' +
    body(color, arms, outline) +
    (layer.under ?? '') +
    face(expression, blink, PALETTE[color].deep) +
    (framed || !extras ? '' : (EXTRAS[expression] ?? '')) +
    (prop ? PROPS[prop] : '') +
    (framed ? '' : (layer.ambient ?? '')) +
    (layer.over ?? '') +
    '</g>'
  );
}

/**
 * La mascota completa como documento SVG, siempre centrada en su centro visual. Con `framed`,
 * para un círculo (el botón de Hoy): más margen y sin lo que sale por fuera. Con `costume`,
 * disfrazada (0.47). Con `options`, otro color o un objeto en la mano (0.74).
 */
export function mascotSvg(
  expression: Expression = 'happy',
  blink = false,
  framed = false,
  costume: Costume | null = null,
  options: MascotOptions = {},
): string {
  const extra: CanvasExtra = costume !== null ? 'costume' : !!options.prop;
  const viewBox = framed
    ? framedViewBox(undefined, costume !== null)
    : plainViewBox(undefined, extra);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}">${drawing(expression, blink, framed, costume, options)}</svg>`;
}

/** Ancho / alto del lienzo de {@link mascotPeekSvg}. */
export const PEEK_RATIO = 116 / 98;

/**
 * Hogarín «asomando» por el borde de abajo (widget «Racha», 0.54): sin círculo detrás, cortada
 * por debajo de la boca y con sitio arriba para el gorro del disfraz.
 */
export function mascotPeekSvg(
  expression: Expression,
  costume: Costume | null = null,
  options: MascotOptions = {},
): string {
  // Con disfraz, más sitio arriba para el objeto grande (0.105), con la misma proporción.
  const viewBox = costume ? '-15.7 -27 131.4 111' : '-8 -14 116 98';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}">${drawing(expression, false, false, costume, options)}</svg>`;
}
