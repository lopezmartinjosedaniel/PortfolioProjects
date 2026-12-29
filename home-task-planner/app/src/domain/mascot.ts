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

/**
 * Disfraces de fiesta (0.47; redibujados en la 0.74). `under` va entre la casa y la cara
 * (antifaz); `over`, encima de todo (gorros y corona, sobre el tejado). En el lienzo de 200.
 */
const COSTUME_LAYERS: Record<Costume, { under?: string; over?: string }> = {
  christmas: {
    over:
      '<path d="M68 22 Q96 -26 134 0 Q150 12 156 28 L136 22 Q120 8 100 10 Z" fill="#D7263D"/>' +
      stroke('M64 22 Q100 8 140 24', 12, FACE) +
      `<circle cx="158" cy="30" r="9" fill="${FACE}"/>`,
  },
  newYear: {
    over:
      `<path d="M86 12 L114 12 L100 -24 Z" fill="${GOLD}"/>` +
      `<path d="M90 2 L110 2 M94 -8 L106 -8" stroke="${INK}" stroke-width="3"/>` +
      '<circle cx="100" cy="-24" r="5" fill="#8E7BD8"/>' +
      stroke('M10 30 q8 -8 16 0 t16 0', 3, '#3F8FD8') +
      stroke('M160 20 q8 -8 16 0 t16 0', 3, '#F27E6B'),
  },
  kings: {
    over:
      `<path d="M74 16 L80 -10 L92 6 L100 -14 L108 6 L120 -10 L126 16 Z" fill="${GOLD}" stroke="#C98F12" stroke-width="3" stroke-linejoin="round"/>` +
      '<circle cx="100" cy="4" r="4" fill="#D7263D"/><circle cx="84" cy="8" r="3" fill="#3F8FD8"/><circle cx="116" cy="8" r="3" fill="#3BAE7C"/>',
  },
  carnival: {
    under:
      '<path d="M30 100 Q66 74 100 92 Q134 74 170 100 Q168 136 132 132 Q112 130 100 118 Q88 130 68 132 Q32 136 30 100 Z" fill="#8E44AD"/>' +
      stroke('M160 96 L184 80', 4, GOLD) +
      '<circle cx="186" cy="78" r="5" fill="#F27E6B"/>',
  },
  valentine: {
    over: heart(178, 34, 9, '#E8506E') + heart(14, 54, 6, '#F59ABF'),
  },
  halloween: {
    over:
      '<path d="M60 18 L140 18 L100 -30 Z" fill="#2A2238"/><ellipse cx="100" cy="18" rx="52" ry="8" fill="#2A2238"/>' +
      `<rect x="86" y="6" width="28" height="7" fill="${GOLD}"/>`,
  },
  // 0.101 (SB5.3): objetos festivos, nunca prendas ni símbolos sagrados.
  muertos: {
    over: [70, 86, 100, 114, 130]
      .map(
        (x, i) =>
          `<circle cx="${x}" cy="${i % 2 ? 8 : 14}" r="9" fill="${i % 2 ? '#F7A21B' : '#F28C0F'}"/>` +
          `<circle cx="${x}" cy="${i % 2 ? 8 : 14}" r="3" fill="#C2600A"/>`,
      )
      .join(''),
  },
  anniversary: {
    over: big(
      '<rect x="164" y="40" width="34" height="20" rx="4" fill="#F59ABF" stroke="#D9668F" stroke-width="3"/>' +
        `<rect x="164" y="40" width="34" height="6" rx="3" fill="${FACE}"/>` +
        '<rect x="179" y="24" width="4" height="16" fill="#3F8FD8"/>' +
        `<ellipse cx="181" cy="20" rx="4" ry="6" fill="${GOLD}"/>`,
      181,
      40,
      1.5,
    ),
  },
  women: {
    over: big(
      stroke('M168 74 L186 36 Q196 14 182 10 Q168 14 178 36 L196 74', 7, '#8E44AD'),
      182,
      40,
      1.2,
    ),
  },
  earth: {
    over:
      '<path d="M143 22 Q132 -4 150 -16 Q166 2 143 22 Z" fill="#3BAE7C" stroke="#2A8A5E" stroke-width="2"/>' +
      stroke('M143 22 Q146 4 150 -12', 2, '#2A8A5E'),
  },
  pride: {
    over: big(
      stroke('M184 80 L184 14', 4, '#8A5A2B') +
        ['#E8504A', '#F28C0F', '#F2D035', '#3BAE7C', '#3F8FD8', '#8E44AD']
          .map((c, i) => `<rect x="186" y="${16 + i * 5}" width="24" height="5" fill="${c}"/>`)
          .join(''),
      190,
      40,
      1.3,
    ),
  },
  easter: {
    over: big(
      '<ellipse cx="184" cy="54" rx="15" ry="20" fill="#9CCAF2" stroke="#5AA9E6" stroke-width="3"/>' +
        stroke('M170 50 q7 -6 14 0 t14 0', 3, '#F59ABF') +
        stroke('M171 62 q6 5 13 0 t13 0', 3, GOLD),
      184,
      54,
      1.3,
    ),
  },
  lantern: {
    over: big(
      stroke('M184 4 L184 20', 3, INK) +
        `<path d="M174 22 L194 22 L198 52 L170 52 Z" fill="${GOLD}" stroke="#C98F12" stroke-width="3" stroke-linejoin="round"/>` +
        '<rect x="178" y="28" width="12" height="18" rx="3" fill="#FFF3C4"/>' +
        `<path d="M172 52 L196 52 L190 60 L178 60 Z" fill="#C98F12"/>`,
      184,
      40,
      1.35,
    ),
  },
  lights: {
    over:
      stroke('M30 52 Q100 6 170 52', 3, '#3F6A4F') +
      [
        [46, 40, '#F2D035'],
        [70, 28, '#E8504A'],
        [100, 24, '#3F8FD8'],
        [130, 28, '#3BAE7C'],
        [154, 40, '#F28C0F'],
      ]
        .map(([x, y, c]) => `<ellipse cx="${x}" cy="${Number(y) + 6}" rx="5" ry="7" fill="${c}"/>`)
        .join(''),
  },
  diya: {
    over: big(
      '<path d="M164 56 Q182 76 200 56 Z" fill="#C2600A" stroke="#8A4208" stroke-width="3" stroke-linejoin="round"/>' +
        `<path d="M182 52 Q174 40 182 28 Q190 40 182 52 Z" fill="${GOLD}"/>` +
        '<path d="M182 50 Q178 42 182 36 Q186 42 182 50 Z" fill="#F28C0F"/>',
      182,
      56,
      1.4,
    ),
  },
  holi: {
    under:
      '<circle cx="52" cy="140" r="9" fill="#E8506E" opacity="0.8"/>' +
      '<circle cx="150" cy="132" r="7" fill="#3F8FD8" opacity="0.8"/>' +
      '<circle cx="120" cy="164" r="6" fill="#F2D035" opacity="0.85"/>' +
      '<circle cx="72" cy="168" r="5" fill="#3BAE7C" opacity="0.8"/>',
    over:
      '<circle cx="20" cy="40" r="7" fill="#8E44AD" opacity="0.8"/>' +
      '<circle cx="186" cy="36" r="8" fill="#F28C0F" opacity="0.8"/>',
  },
  lunarLantern: {
    over: big(
      stroke('M184 2 L184 16', 3, INK) +
        '<rect x="176" y="14" width="16" height="5" rx="2" fill="#F2B632"/>' +
        '<ellipse cx="184" cy="36" rx="18" ry="18" fill="#D7263D"/>' +
        stroke('M184 18 L184 54 M172 24 Q166 36 172 48 M196 24 Q202 36 196 48', 2, '#A51D2F') +
        '<rect x="176" y="53" width="16" height="5" rx="2" fill="#F2B632"/>' +
        stroke('M184 58 L184 70', 3, '#F2B632'),
      184,
      40,
      1.3,
    ),
  },
  nowruz: {
    over: big(
      '<path d="M166 58 L200 58 L196 74 L170 74 Z" fill="#C98F4A" stroke="#8A5A2B" stroke-width="3" stroke-linejoin="round"/>' +
        [170, 176, 183, 190, 196]
          .map((x, i) =>
            stroke(`M${x + 1} 58 L${x + (i - 2) * 2} ${36 - (i % 2) * 8}`, 3, '#3BAE7C'),
          )
          .join(''),
      183,
      62,
      1.5,
    ),
  },
};

/** Las capas de un disfraz, para los iconos de fiesta de la app (scripts/iconos-fiesta.mjs). */
export function costumeLayers(costume: Costume): { under?: string; over?: string } {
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
export function framedViewBox(margin = 1 / 12): string {
  return square(HOUSE_RADIUS * (1 + margin));
}

/**
 * Lienzo normal: también centrada en su centro visual, con un pequeño margen (caben el confeti y
 * las «z»: todas las caras salen al mismo tamaño). Con disfraz u objeto, algo más grande.
 */
export function plainViewBox(margin = 0.08, extra = false): string {
  return square(extra ? HOUSE_CENTER.y + 16 : HALF_EXTENT * (1 + margin));
}

/**
 * Dónde cae un punto del dibujo (en su espacio de 200 × 200) dentro del lienzo normal, de 0 a 1
 * (0.76): para poner encima lo que se anima aparte, como las zetas o el humo de la chimenea.
 */
export function mascotPoint(x: number, y: number, extra = false): { x: number; y: number } {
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
  const layer = costume ? COSTUME_LAYERS[costume] : {};
  const arms = prop ? PROP_ARMS[prop] : POSE[expression];
  return (
    '<g transform="scale(0.5)">' +
    body(color, arms, outline) +
    (layer.under ?? '') +
    face(expression, blink, PALETTE[color].deep) +
    (framed || !extras ? '' : (EXTRAS[expression] ?? '')) +
    (prop ? PROPS[prop] : '') +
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
  const extra = costume !== null || !!options.prop;
  const viewBox = framed ? framedViewBox() : plainViewBox(undefined, extra);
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
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-8 -14 116 98">${drawing(expression, false, false, costume, options)}</svg>`;
}
