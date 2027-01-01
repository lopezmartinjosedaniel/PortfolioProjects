/**
 * Hogarín, la mascota (HU14.2), como SVG en texto: lo dibujan igual la app (`ui/Mascot`) y el
 * widget de la pantalla de inicio (0.38), que no puede usar componentes de react-native-svg.
 */

import { accessoryDef, type Accessory } from './accessories';
import type { Costume } from './festive';
import { INTL_DAYS, INTL_SYMBOLS, type IntlDayId } from './intlDays';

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
const confetti = (items: [number, number, string][]) =>
  items
    .map(
      ([x, y, c], i) =>
        `<rect x="${x - 5}" y="${y - 3}" width="10" height="6" rx="2" fill="${c}" transform="rotate(${i % 2 ? -25 : 20} ${x} ${y})"/>`,
    )
    .join('');
/** Farolillo redondo (Año Nuevo lunar), colgado de (x, y). */
const roundLantern = (x: number, y: number) =>
  stroke(`M${x} ${y} L${x} ${y + 8}`, 3, INK) +
  `<rect x="${x - 11}" y="${y + 7}" width="22" height="6" rx="2" fill="${GOLD}"/>` +
  `<ellipse cx="${x}" cy="${y + 30}" rx="25" ry="22" fill="#D7263D"/>` +
  stroke(
    `M${x} ${y + 9} L${x} ${y + 51} M${x - 15} ${y + 16} Q${x - 22} ${y + 30} ${x - 15} ${y + 44} M${x + 15} ${y + 16} Q${x + 22} ${y + 30} ${x + 15} ${y + 44}`,
    2.5,
    '#A51D2F',
  ) +
  `<rect x="${x - 11}" y="${y + 49}" width="22" height="6" rx="2" fill="${GOLD}"/>` +
  stroke(`M${x} ${y + 55} L${x} ${y + 66}`, 3, GOLD);
/** Flor de cempasúchil. */
const marigold = (x: number, y: number, r: number, c: string) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>` +
  `<circle cx="${x}" cy="${y}" r="${r * 0.62}" fill="#F7B733"/>` +
  `<circle cx="${x}" cy="${y}" r="${r * 0.3}" fill="#C2600A"/>`;
/** Soporte que sale de la chimenea para colgar un farolillo en (188, -20). */
const BRACKET = stroke('M146 30 L146 -22 L190 -22', 6, '#8A5A2B');

/**
 * Disfraces de fiesta (0.47; redibujados en la 0.74 y en la 0.105, lienzo de UX 44). En el
 * lienzo de 200, y cada uno anclado a un sitio de Hogarín (EN1 B): el pico del tejado, la
 * chimenea o el borde del tejado.
 * - `under` va entre la casa y la cara (antifaz, manchas de color);
 * - `over` es el objeto de la fiesta: grande, siempre arriba y fuera del brazo que saluda (DF1 A,
 *   DF2 A). Lleva el contorno de Hogarín (EN2 B) y se mueve con su cara (EN3 B);
 * - `front` va delante del objeto y no se mueve: el borde de la chimenea, para que lo que sale de
 *   ella salga de dentro;
 * - `ambient`, un toque de ambiente alrededor (DF3 B). El icono de la app no lo lleva.
 * Regla de la 0.101 (SB5.3): objetos festivos, nunca prendas ni símbolos sagrados.
 */
export type CostumeAnchor = 'roof' | 'chimney' | 'eaves';
type CostumeLayers = {
  anchor: CostumeAnchor;
  under?: string;
  over: string;
  front?: (roof: string, deep: string, outline: number) => string;
  ambient?: string;
  /** Lo que cambia en el icono de la app, donde el logo tiene otra forma. */
  icon?: { under?: string; over?: string };
};
/** El borde de la chimenea, delante de lo que sale de ella. */
const CHIMNEY_LIP = (roof: string, deep: string, o: number) =>
  `<rect x="127" y="16" width="32" height="12" rx="3" fill="${roof}" stroke="${deep}" stroke-width="${o}"/>`;

/**
 * Antifaz de carnaval alrededor de dos ojos en (lx, y) y (rx, y) de radio r: dorado, con borde
 * oscuro y agujeros, para que los ojos se vean siempre y destaque con cualquier color de Hogarín.
 */
function domino(lx: number, rx: number, y: number, r: number): string {
  const k = (n: number) => Math.round(n * 10) / 10;
  const w = r * 1.75;
  const hole = r + Math.max(3, r * 0.18);
  const outer =
    `M${k(lx - w - r * 0.7)} ${k(y - r * 0.9)} ` +
    `Q${k(lx - w * 0.4)} ${k(y - w)} ${k((lx + rx) / 2)} ${k(y - r * 0.55)} ` +
    `Q${k(rx + w * 0.4)} ${k(y - w)} ${k(rx + w + r * 0.7)} ${k(y - r * 0.9)} ` +
    `Q${k(rx + w)} ${k(y + w)} ${k(rx)} ${k(y + w * 0.85)} ` +
    `Q${k((lx + rx) / 2 + r * 0.6)} ${k(y + w * 0.8)} ${k((lx + rx) / 2)} ${k(y + r * 0.35)} ` +
    `Q${k((lx + rx) / 2 - r * 0.6)} ${k(y + w * 0.8)} ${k(lx)} ${k(y + w * 0.85)} ` +
    `Q${k(lx - w)} ${k(y + w)} ${k(lx - w - r * 0.7)} ${k(y - r * 0.9)} Z`;
  const circle = (cx: number) =>
    `M${k(cx - hole)} ${k(y)} a${k(hole)} ${k(hole)} 0 1 0 ${k(hole * 2)} 0 a${k(hole)} ${k(hole)} 0 1 0 ${k(-hole * 2)} 0 Z`;
  return (
    `<path d="${outer} ${circle(lx)} ${circle(rx)}" fill="${GOLD}" fill-rule="evenodd" stroke="#6B2C91" stroke-width="${k(Math.max(2, r * 0.18))}" stroke-linejoin="round"/>` +
    `<circle cx="${k(lx - w - r * 0.5)}" cy="${k(y - r * 0.95)}" r="${k(r * 0.28)}" fill="#E8506E"/>` +
    `<circle cx="${k(rx + w + r * 0.5)}" cy="${k(y - r * 0.95)}" r="${k(r * 0.28)}" fill="#3F8FD8"/>`
  );
}

/** Formas que el contorno (EN2 B) copia en oscuro. */
const SHAPE = /<(path|circle|ellipse|rect)\b([^>]*?)\/>/g;

/** Lazo de solidaridad (8M): bucle arriba y puntas cruzadas, prendido en la chimenea. */
const awarenessRibbon = (color: string, shine: string) =>
  stroke(
    'M120 44 L143 4 Q158 -20 154 -34 Q150 -46 143 -46 Q136 -46 132 -34 Q128 -20 143 4',
    13,
    color,
  ) +
  stroke('M143 4 L166 44', 13, color) +
  stroke('M138 -34 Q140 -42 146 -40', 3, shine);

/** Banderín arcoíris clavado en la chimenea. */
const PRIDE_FLAG =
  stroke('M143 26 L143 -46', 5, '#8A5A2B') +
  ['#E8504A', '#F28C0F', '#F2D035', '#3BAE7C', '#3F8FD8', '#8E44AD']
    .map((c, i) => `<rect x="146" y="${-44 + i * 7}" width="44" height="7" fill="${c}"/>`)
    .join('') +
  `<circle cx="143" cy="-47" r="5" fill="${GOLD}"/>`;

const COSTUME_LAYERS: Record<Costume, CostumeLayers> = {
  // Gorro de Papá Noel sobre el pico del tejado, de una pieza: ribete recto de borreguito en el
  // borde y el cono que cae a un lado con su pompón.
  christmas: {
    anchor: 'roof',
    over:
      '<path d="M60 30 Q60 -26 110 -38 Q156 -46 180 -6 Q168 4 156 0 Q146 -18 126 -16 Q140 4 140 30 Z" fill="#D7263D"/>' +
      stroke('M126 -16 Q146 -18 156 0', 4, '#A51D2F') +
      `<rect x="50" y="20" width="100" height="24" rx="12" fill="${FACE}"/>` +
      `<circle cx="176" cy="-2" r="14" fill="${FACE}"/>`,
    ambient: flake(14, 34, 8) + flake(196, 44, 6) + flake(24, -12, 6),
  },
  newYear: {
    anchor: 'roof',
    over:
      `<path d="M66 48 L100 19 L134 48 L100 -34 Z" fill="${GOLD}"/>` +
      stroke('M84 8 L116 8 M91 -12 L109 -12', 5, '#8E7BD8') +
      stroke('M66 48 L100 19 L134 48', 6, '#E8504A') +
      '<circle cx="100" cy="-38" r="9" fill="#E8504A"/>',
    ambient:
      stroke('M4 40 q9 -10 18 0 t18 0', 4, '#3F8FD8') +
      stroke('M160 4 q9 -10 18 0 t18 0', 4, '#F27E6B') +
      confetti([
        [30, 6, '#3BAE7C'],
        [176, 40, GOLD],
      ]),
  },
  kings: {
    anchor: 'roof',
    over:
      `<path d="M60 52 L100 19 L140 52 L144 2 L122 20 L100 -26 L78 20 L56 2 Z" fill="${GOLD}"/>` +
      '<circle cx="100" cy="4" r="7" fill="#D7263D"/><circle cx="78" cy="30" r="5" fill="#3F8FD8"/><circle cx="122" cy="30" r="5" fill="#3BAE7C"/>' +
      '<circle cx="56" cy="0" r="5" fill="#C98F12"/><circle cx="100" cy="-28" r="5" fill="#C98F12"/><circle cx="144" cy="0" r="5" fill="#C98F12"/>',
    ambient: sparkle(22, 20, 10) + sparkle(184, 30, 8) + sparkle(36, -14, 6),
  },
  carnival: {
    anchor: 'chimney',
    // Antifaz con agujeros: los ojos se ven siempre (0.105).
    under: domino(68, 132, EYE_Y, EYE_R),
    // En el icono, los ojos del logo están más juntos y más arriba.
    icon: { under: domino(77.4, 120.4, 90.3, 11.5) },
    // Serpentinas que salen de la chimenea.
    over:
      stroke('M138 24 Q120 0 130 -16 Q140 -32 122 -44', 6, '#E8504A') +
      stroke('M143 24 Q150 -4 144 -20 Q138 -36 156 -46', 6, GOLD) +
      stroke('M148 24 Q170 4 172 -14 Q174 -30 190 -32', 6, '#3F8FD8'),
    front: CHIMNEY_LIP,
    ambient:
      confetti([
        [14, 30, '#E8504A'],
        [30, -6, GOLD],
        [62, -24, '#3BAE7C'],
      ]) + stroke('M0 70 q8 -10 16 0 t16 0', 4, '#F27E6B'),
  },
  valentine: {
    anchor: 'roof',
    over: heart(100, -8, 22, '#E8506E') + heart(150, -24, 10, '#F59ABF'),
    ambient: heart(20, 40, 9, '#F59ABF') + heart(194, 34, 7, '#E8506E'),
  },
  halloween: {
    anchor: 'roof',
    over:
      '<path d="M66 44 L100 22 L134 44 L120 -6 L132 -40 L94 -14 Z" fill="#3A2D52"/>' +
      '<path d="M71 36 L100 18 L129 36 L126 26 L100 10 L74 26 Z" fill="#F28C0F"/>' +
      '<path d="M26 64 L100 17 L174 64 Q172 72 162 70 L100 31 L38 70 Q28 72 26 64 Z" fill="#3A2D52"/>',
    ambient:
      '<ellipse cx="6" cy="186" rx="20" ry="16" fill="#F28C0F" stroke="#B8600A" stroke-width="3"/>' +
      stroke('M6 170 L8 162', 4, '#3B7A3B') +
      '<path d="M-2 182 L2 178 L6 182 M10 182 L14 178 L18 182" stroke="#3A2D52" stroke-width="3" fill="none"/>' +
      '<path d="M164 -10 q8 -10 16 0 q8 -10 16 0 q-8 4 -16 10 q-8 -6 -16 -10 Z" fill="#3A2D52"/>',
  },
  // Flores a lo largo del tejado, como una guirnalda.
  muertos: {
    anchor: 'eaves',
    over:
      stroke('M36 70 L100 16 L164 70', 4, '#3B7A3B') +
      [
        [40, 62, 12, '#F28C0F'],
        [62, 44, 14, '#F7A21B'],
        [82, 26, 15, '#F28C0F'],
        [100, 10, 16, '#F7A21B'],
        [118, 26, 15, '#F28C0F'],
        [138, 44, 14, '#F7A21B'],
        [160, 62, 12, '#F28C0F'],
      ]
        .map(([x, y, r, c]) => marigold(Number(x), Number(y), Number(r), String(c)))
        .join(''),
    ambient:
      '<ellipse cx="16" cy="40" rx="6" ry="4" fill="#F7A21B" transform="rotate(30 16 40)"/>' +
      '<ellipse cx="190" cy="34" rx="6" ry="4" fill="#F28C0F" transform="rotate(-30 190 34)"/>' +
      '<ellipse cx="30" cy="-10" rx="5" ry="3.5" fill="#F28C0F" transform="rotate(10 30 -10)"/>',
  },
  // Tarta sobre la chimenea.
  anniversary: {
    anchor: 'chimney',
    over:
      '<rect x="116" y="-6" width="54" height="28" rx="6" fill="#F59ABF"/>' +
      `<path d="M116 2 Q123 10 130 2 Q137 10 143 2 Q150 10 157 2 Q164 10 170 2 L170 0 Q170 -6 164 -6 L122 -6 Q116 -6 116 0 Z" fill="${FACE}"/>` +
      '<rect x="140" y="-26" width="6" height="20" rx="2" fill="#3F8FD8"/>' +
      `<path d="M143 -28 Q135 -36 143 -46 Q151 -36 143 -28 Z" fill="${GOLD}"/>`,
    ambient: confetti([
      [20, 30, '#3F8FD8'],
      [190, 46, '#F59ABF'],
      [44, -8, GOLD],
    ]),
  },
  // Lazo violeta de solidaridad, prendido en la chimenea (0.105: el de antes no se reconocía).
  women: {
    anchor: 'chimney',
    over: awarenessRibbon('#8E44AD', '#C9A2E6'),
    // En el icono, el lazo violeta lleva borde blanco, como el logo, sobre un lila más suave.
    icon: { over: outlined(awarenessRibbon('#6E2A99', '#B98AD9'), '#FFFFFF', 7) },
    ambient: [
      [24, 22, 8],
      [194, 50, 6],
      [58, -16, 6],
    ]
      .map(
        ([x, y, r]) =>
          [0, 72, 144, 216, 288]
            .map(
              (a) =>
                `<ellipse cx="${x}" cy="${y - r * 0.6}" rx="${r * 0.42}" ry="${r * 0.62}" fill="#B57EDC" transform="rotate(${a} ${x} ${y})"/>`,
            )
            .join('') + `<circle cx="${x}" cy="${y}" r="${r * 0.3}" fill="${GOLD}"/>`,
      )
      .join(''),
  },
  // Brote que sale de dentro de la chimenea.
  earth: {
    anchor: 'chimney',
    over:
      stroke('M143 24 Q140 0 146 -22', 5, '#1E7A52') +
      '<path d="M146 -18 Q120 -26 118 -48 Q146 -48 146 -18 Z" fill="#3BAE7C"/>' +
      '<path d="M146 -12 Q170 -34 194 -24 Q180 4 146 -12 Z" fill="#6FCF97"/>',
    front: CHIMNEY_LIP,
    ambient:
      '<circle cx="6" cy="184" r="18" fill="#5AA9E6" stroke="#1F5A8E" stroke-width="3"/>' +
      '<path d="M-6 176 Q2 170 8 178 Q16 174 16 184 Q8 192 0 188 Z" fill="#3BAE7C"/>' +
      sparkle(26, 24, 7, '#6FCF97'),
  },
  // Banderín clavado en la chimenea.
  pride: {
    anchor: 'chimney',
    over: PRIDE_FLAG,
    // En el icono, sobre el fondo arcoíris, el banderín lleva borde blanco, como el logo.
    icon: { over: outlined(PRIDE_FLAG, '#FFFFFF', 8) },
    front: CHIMNEY_LIP,
    ambient: ['#E8504A', '#F2D035', '#3F8FD8']
      .map((c, i) => sparkle([22, 44, 6][i], [26, -10, 64][i], [8, 6, 6][i], c))
      .join(''),
  },
  // Huevo en un nido sobre el pico del tejado.
  easter: {
    anchor: 'roof',
    over:
      '<ellipse cx="100" cy="-10" rx="22" ry="28" fill="#9CCAF2"/>' +
      stroke('M80 -16 q7 -7 14 0 t14 0 t12 0', 4, '#F59ABF') +
      stroke('M80 -2 q7 6 14 0 t14 0 t12 0', 4, GOLD) +
      '<path d="M64 40 L100 12 L136 40 Q140 24 128 12 L100 2 L72 12 Q60 24 64 40 Z" fill="#C98F4A"/>' +
      stroke('M74 18 L96 10 M104 10 L126 18', 3, '#8A5A2B'),
    ambient:
      '<ellipse cx="8" cy="186" rx="11" ry="14" fill="#F59ABF" stroke="#D9668F" stroke-width="3"/>' +
      '<ellipse cx="192" cy="40" rx="8" ry="10" fill="#F2D035" stroke="#C9A812" stroke-width="3"/>' +
      sparkle(24, 30, 7, '#9CCAF2'),
  },
  // Farolillo colgado de un soporte que sale de la chimenea.
  lantern: {
    anchor: 'chimney',
    over:
      BRACKET +
      stroke('M188 -22 L188 -12', 3, INK) +
      `<path d="M176 -12 L200 -12 L205 22 L171 22 Z" fill="${GOLD}"/>` +
      '<rect x="181" y="-5" width="14" height="22" rx="3" fill="#FFF3C4"/>' +
      '<path d="M173 22 L203 22 L196 31 L180 31 Z" fill="#C98F12"/>',
    front: CHIMNEY_LIP,
    ambient: sparkle(26, 20, 8) + sparkle(100, -26, 7) + sparkle(50, -18, 5),
  },
  lights: {
    anchor: 'eaves',
    over:
      stroke(
        'M14 90 Q14 74 22 82 Q36 74 44 64 Q58 56 66 46 Q80 38 88 28 Q100 34 112 28 Q120 38 134 46 Q142 56 156 64 Q164 74 178 82 Q186 74 188 90',
        4,
        '#3F6A4F',
      ) +
      [
        [22, 82, '#F2D035'],
        [44, 64, '#E8504A'],
        [66, 46, '#3F8FD8'],
        [88, 28, '#3BAE7C'],
        [112, 28, '#F28C0F'],
        [134, 46, '#8E7BD8'],
        [156, 64, '#E8504A'],
        [178, 82, '#F2D035'],
      ]
        .map(
          ([x, y, c]) =>
            `<rect x="${Number(x) - 4}" y="${y}" width="8" height="6" rx="1" fill="#3F6A4F"/>` +
            `<ellipse cx="${x}" cy="${Number(y) + 14}" rx="7" ry="10" fill="${c}"/>`,
        )
        .join(''),
    ambient: sparkle(16, 16, 7) + sparkle(190, 20, 7) + sparkle(100, -26, 6),
  },
  // Lamparita sobre la chimenea.
  diya: {
    anchor: 'chimney',
    over:
      '<path d="M114 10 Q143 44 172 10 Z" fill="#C2600A"/>' +
      `<path d="M143 4 Q128 -18 143 -42 Q158 -18 143 4 Z" fill="${GOLD}"/>` +
      '<path d="M143 1 Q136 -12 143 -24 Q150 -12 143 1 Z" fill="#F28C0F"/>',
    ambient: sparkle(24, 24, 8) + sparkle(194, 46, 7) + sparkle(70, -14, 6),
  },
  // Nube de colores que sale de la chimenea.
  holi: {
    anchor: 'chimney',
    under:
      '<circle cx="60" cy="140" r="14" fill="#E8506E" opacity="0.85"/>' +
      '<circle cx="146" cy="134" r="12" fill="#3F8FD8" opacity="0.85"/>' +
      '<circle cx="118" cy="168" r="10" fill="#F2D035" opacity="0.9"/>',
    over:
      '<circle cx="136" cy="0" r="16" fill="#8E44AD"/>' +
      '<circle cx="158" cy="-14" r="18" fill="#E8506E"/>' +
      '<circle cx="128" cy="-28" r="14" fill="#F2D035"/>' +
      '<circle cx="180" cy="-34" r="11" fill="#3F8FD8"/>' +
      '<circle cx="150" cy="-42" r="9" fill="#3BAE7C"/>',
    front: CHIMNEY_LIP,
    ambient:
      '<circle cx="18" cy="58" r="8" fill="#3BAE7C" opacity="0.85"/>' +
      '<circle cx="60" cy="-6" r="8" fill="#F28C0F" opacity="0.85"/>' +
      '<circle cx="24" cy="18" r="6" fill="#E8506E" opacity="0.8"/>',
  },
  lunarLantern: {
    anchor: 'chimney',
    over: BRACKET + roundLantern(188, -22),
    front: CHIMNEY_LIP,
    ambient:
      `<g transform="translate(22 10) scale(0.55) translate(-22 -10)">${roundLantern(22, 10)}</g>` +
      sparkle(100, -30, 7) +
      sparkle(60, -20, 6),
  },
  // Plato de brotes sobre la chimenea.
  nowruz: {
    anchor: 'chimney',
    over:
      [118, 126, 135, 143, 151, 160, 168]
        .map((x, i) =>
          stroke(
            `M${x} 8 L${x + (i - 3) * 3} ${-30 + (i % 2) * 12}`,
            4,
            i % 2 ? '#6FCF97' : '#3BAE7C',
          ),
        )
        .join('') +
      '<path d="M112 6 L174 6 L166 26 L120 26 Z" fill="#C98F4A"/>' +
      stroke('M114 14 L172 14', 4, '#E8504A'),
    ambient:
      '<ellipse cx="22" cy="30" rx="8" ry="4" fill="#6FCF97" transform="rotate(-30 22 30)"/>' +
      '<ellipse cx="192" cy="44" rx="7" ry="3.5" fill="#3BAE7C" transform="rotate(30 192 44)"/>' +
      sparkle(56, -14, 6),
  },
  // Días internacionales (0.105, ID2 B): un símbolo pequeño sobre la chimenea, sin ambiente. En el
  // icono, más grande y con borde blanco, como el logo.
  ...(Object.fromEntries(
    INTL_DAYS.map((d): [IntlDayId, CostumeLayers] => [
      d.id,
      {
        anchor: 'chimney',
        over: INTL_SYMBOLS[d.id],
        icon: {
          over: `<g transform="translate(143 -4) scale(1.35) translate(-143 4)">${outlined(INTL_SYMBOLS[d.id], '#FFFFFF', 6)}</g>`,
        },
      },
    ]),
  ) as Record<IntlDayId, CostumeLayers>),
};

/**
 * El contorno de Hogarín para un objeto (EN2 B): una copia de cada forma en su color oscuro, más
 * gruesa, debajo del objeto. Así el objeto se separa del cuerpo sea cual sea su color.
 */
export function outlined(svg: string, deep: string, width: number): string {
  const silhouette = svg.replace(SHAPE, (_m, tag: string, attrs: string) => {
    const sw = Number(/stroke-width="([\d.]+)"/.exec(attrs)?.[1] ?? 0);
    const stroked = /stroke="(?!none)/.test(attrs);
    const filled = !/fill="none"/.test(attrs);
    const rest = attrs.replace(
      /\s(fill|stroke|stroke-width|opacity|stroke-linejoin|stroke-linecap)="[^"]*"/g,
      '',
    );
    const w = Math.round(((stroked ? sw : 0) + width) * 10) / 10;
    return `<${tag}${rest} fill="${filled ? deep : 'none'}" stroke="${deep}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"/>`;
  });
  return silhouette + svg;
}

/** Centro sobre el que gira el objeto en cada anclaje. */
const ANCHOR_AT: Record<CostumeAnchor, [number, number]> = {
  roof: [100, 20],
  chimney: [143, 22],
  eaves: [100, 40],
};
/**
 * Cómo se mueve el objeto con la cara (EN3 B): salta al celebrar, se cae de lado al dormir, se
 * ladea si está preocupada y sube si se sorprende. Lo que va por el borde del tejado solo sube un
 * poco.
 */
export function costumeMove(expression: Expression, anchor: CostumeAnchor): string {
  const [x, y] = ANCHOR_AT[anchor];
  if (anchor === 'eaves')
    return expression === 'celebrate' || expression === 'surprised' ? 'translate(0 -4)' : '';
  switch (expression) {
    case 'celebrate':
      return `translate(0 -6) rotate(-6 ${x} ${y})`;
    case 'sleepy':
      return `rotate(12 ${x} ${y}) translate(4 6)`;
    case 'worried':
      return `rotate(-7 ${x} ${y})`;
    case 'surprised':
      return 'translate(0 -6)';
    case 'thinking':
      return `rotate(5 ${x} ${y})`;
    default:
      return '';
  }
}

/**
 * Colores del fondo del icono de la app en cada fiesta (0.105, DF4 B): degradado de arriba a la
 * izquierda a abajo a la derecha. El logo blanco y el objeto van encima.
 */
export const COSTUME_ICON_BACKGROUND: Record<Costume, string[]> = {
  christmas: ['#2B4C7E', '#152844'],
  newYear: ['#3A2F6B', '#1C1640'],
  kings: ['#5B3A94', '#33205C'],
  carnival: ['#E0457B', '#8E44AD'],
  valentine: ['#9E2B54', '#5E1733'],
  // Naranja de calabaza: el sombrero oscuro se distingue (en morado no se veía).
  halloween: ['#F08A24', '#B4520C'],
  muertos: ['#B5179E', '#6A0F5C'],
  anniversary: ['#3F8FD8', '#1F5A8E'],
  // Días de reivindicación (8M, Tierra, Orgullo): solo su color, sin adornos.
  women: ['#B48AD3', '#9465BA'],
  earth: ['#2E9E5B', '#1E6B8E'],
  pride: ['#E8504A', '#F28C0F', '#F2D035', '#3BAE7C', '#3F8FD8', '#8E44AD'],
  easter: ['#3F8FD8', '#24609E'],
  lantern: ['#1F3A5F', '#0F1F36'],
  lights: ['#2B2350', '#141029'],
  diya: ['#7A1F5C', '#3E0F30'],
  holi: ['#F28C0F', '#8E44AD'],
  lunarLantern: ['#E8A317', '#B86E0A'],
  nowruz: ['#2BA3A0', '#17706E'],
  ...(Object.fromEntries(
    INTL_DAYS.map((d): [IntlDayId, string[]] => [d.id, d.background]),
  ) as Record<IntlDayId, string[]>),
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
  /** Accesorio del armario (0.107, GM2 A). Con disfraz de fiesta no se pone. */
  accessory?: Accessory | null;
};

function drawing(
  expression: Expression,
  blink: boolean,
  framed: boolean,
  costume: Costume | null,
  {
    color = 'verde',
    prop = null,
    outline = OUTLINE,
    extras = true,
    accessory = null,
  }: MascotOptions,
): string {
  const layer = costume
    ? COSTUME_LAYERS[costume]
    : accessory
      ? { anchor: accessoryDef(accessory).anchor, over: accessoryDef(accessory).over }
      : null;
  const arms = prop ? PROP_ARMS[prop] : POSE[expression];
  const { roof, deep } = PALETTE[color];
  let dress = '';
  if (layer) {
    const move = costumeMove(expression, layer.anchor);
    const object = outlined(layer.over, deep, Math.round(outline * 1.6));
    dress =
      // Dormida, sin ambiente; en el botón redondo tampoco (quedaría fuera del círculo).
      (framed || expression === 'sleepy' || !('ambient' in layer) ? '' : (layer.ambient ?? '')) +
      (move ? `<g transform="${move}">${object}</g>` : object) +
      ('front' in layer ? (layer.front?.(roof, deep, outline) ?? '') : '');
  }
  return (
    '<g transform="scale(0.5)">' +
    body(color, arms, outline) +
    (layer && 'under' in layer ? (layer.under ?? '') : '') +
    face(expression, blink, deep) +
    (framed || !extras ? '' : (EXTRAS[expression] ?? '')) +
    (prop ? PROPS[prop] : '') +
    dress +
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
  const tall = costume !== null || tallAccessory(options.accessory);
  const extra: CanvasExtra = tall ? 'costume' : !!options.prop;
  const viewBox = framed ? framedViewBox(undefined, tall) : plainViewBox(undefined, extra);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}">${drawing(expression, blink, framed, costume, options)}</svg>`;
}

const tallAccessory = (a: Accessory | null | undefined) => !!a && accessoryDef(a).tall;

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
  const viewBox =
    costume || tallAccessory(options.accessory) ? '-15.7 -27 131.4 111' : '-8 -14 116 98';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}">${drawing(expression, false, false, costume, options)}</svg>`;
}
