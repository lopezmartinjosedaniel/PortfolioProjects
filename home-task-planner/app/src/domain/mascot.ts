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

// La casa y la cara tienen colores fijos (los del logo): se ven igual en el tema claro y oscuro.
// Desde la 0.55 (modelado «suave 3D»): degradado de hoja a bosque, brillo arriba a la izquierda,
// esquinas redondeadas y patitas.
const BODY = '#2E7D5B';
const BODY_LIGHT = '#5CC492';
const BODY_DARK = '#1E5E42';
const FACE = '#FFFFFF';
const PUPIL = '#1C2321';
const CHEEK = '#F29E8E';

/** La casa del logo, con chimenea, en un lienzo de 100 × 100. */
const HOUSE =
  'M50 10 C47.5 10 45.6 11 43.8 12.5 L12.5 38.5 C10 40.6 9 43 9 46.2 L9 84 C9 88.5 11.5 91 16 91 L84 91 C88.5 91 91 88.5 91 84 L91 46.2 C91 43 90 40.6 87.5 38.5 L75 28.2 L75 16 C75 14.4 74.1 13.5 72.5 13.5 L66.5 13.5 C64.9 13.5 64 14.4 64 16 L64 19.1 L56.2 12.5 C54.4 11 52.5 10 50 10 Z';

/** El ✓ del logo como boca. */
const CHECK = 'M42 71.5 L48.5 77.5 L59 66.5';

type Eye = 'open' | 'closed' | 'happy' | 'big' | 'look-up';

const line = (d: string, width: number, color = FACE) =>
  `<path d="${d}" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`;

/** Altura de los ojos: arriba, para que el ✓ de la boca nunca los toque (0.55). */
const EYE_Y = 50;

function eyeShape(x: number, kind: Eye): string {
  const y = EYE_Y;
  if (kind === 'closed') return line(`M${x - 7} ${y} Q${x} ${y + 4.5} ${x + 7} ${y}`, 3.4);
  if (kind === 'happy') return line(`M${x - 7} ${y + 2} Q${x} ${y - 6} ${x + 7} ${y + 2}`, 3.6);
  const rx = kind === 'big' ? 9 : 8.2;
  const ry = kind === 'big' ? 10.4 : 9.6;
  const dx = kind === 'look-up' ? 1.8 : 0.8;
  const dy = kind === 'look-up' ? -2.6 : 1.6;
  const r = kind === 'big' ? 4.9 : 4.6;
  return (
    `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${FACE}"/>` +
    `<circle cx="${x + dx}" cy="${y + dy}" r="${r}" fill="${PUPIL}"/>` +
    `<circle cx="${x + dx + 1.8}" cy="${y + dy - 2.4}" r="1.7" fill="${FACE}"/>` +
    `<circle cx="${x + dx - 1.6}" cy="${y + dy + 2}" r="0.8" fill="${FACE}"/>`
  );
}

/**
 * Cejas. `tilt` > 0 sube el lado de dentro (preocupada); < 0 lo baja (decidida). `lift` sube las
 * dos y `raiseRight` solo la derecha (pensativa).
 */
function brows({ tilt = 0, lift = 0, raiseRight = 0 } = {}): string {
  const base = 35 - lift;
  const brow = (x: number, innerOnRight: boolean, up: number) => {
    const y = base - up;
    const inner = y - tilt;
    const outer = y + tilt * 0.4;
    const [l, r] = innerOnRight ? [outer, inner] : [inner, outer];
    return line(`M${x - 7} ${l} Q${x} ${Math.min(l, r) - 2.5} ${x + 7} ${r}`, 3);
  };
  return brow(36, true, 0) + brow(64, false, raiseRight);
}

const mouth = () => line(CHECK, 5.2);
const cheeks = () =>
  `<ellipse cx="24" cy="65" rx="5" ry="3.2" fill="${CHEEK}" opacity="0.75"/>` +
  `<ellipse cx="76" cy="65" rx="5" ry="3.2" fill="${CHEEK}" opacity="0.75"/>`;

function face(expression: Expression, blink: boolean, framed = false): string {
  const eye = (kind: Eye): Eye =>
    blink && kind !== 'happy' && kind !== 'closed' ? 'closed' : kind;
  switch (expression) {
    case 'celebrate':
      return (
        brows({ lift: 3 }) +
        eyeShape(36, 'happy') +
        eyeShape(64, 'happy') +
        `<path d="M37 65 Q50 85 63 65 Z" fill="${PUPIL}" stroke="${FACE}" stroke-width="2.5" stroke-linejoin="round"/>` +
        line('M44 73 Q50 77 56 73', 3, CHEEK) +
        cheeks()
      );
    case 'wink':
      return (
        brows({ lift: 1, raiseRight: 1.5 }) +
        eyeShape(36, eye('open')) +
        eyeShape(64, 'happy') +
        cheeks() +
        mouth()
      );
    case 'worried':
      return (
        brows({ tilt: 4, lift: 1 }) +
        eyeShape(36, eye('open')) +
        eyeShape(64, eye('open')) +
        line('M41 72 Q45.5 68.5 50 72 Q54.5 75.5 59 72', 3.2)
      );
    case 'thinking':
      return (
        brows({ raiseRight: 5 }) +
        eyeShape(36, eye('look-up')) +
        eyeShape(64, eye('look-up')) +
        line('M44 72 L58 70', 3.2)
      );
    case 'surprised':
      return (
        brows({ lift: 5 }) +
        eyeShape(36, eye('big')) +
        eyeShape(64, eye('big')) +
        `<ellipse cx="50" cy="72" rx="5" ry="6" fill="${PUPIL}" stroke="${FACE}" stroke-width="2.5"/>`
      );
    case 'sleepy':
      // Las «z» como trazos: el widget no tiene fuentes para texto dentro del SVG.
      return (
        brows({ lift: -1 }) +
        eyeShape(36, 'closed') +
        eyeShape(64, 'closed') +
        line('M46 72 Q50 74 54 72', 3.2) +
        // Enmarcada en un círculo, las «z» se saldrían: bastan los ojos cerrados.
        (framed
          ? ''
          : line('M80 14 L87 14 L80 22 L87 22', 2.4, BODY) +
            line('M90 4 L95 4 L90 10 L95 10', 2, BODY))
      );
    case 'happy':
    default:
      return brows() + eyeShape(36, eye('open')) + eyeShape(64, eye('open')) + cheeks() + mouth();
  }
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

/**
 * Disfraces de fiesta (0.47). `under` va entre la casa y la cara (antifaz, corazones); `over`,
 * encima de todo (gorros y corona, sobre el tejado). Dentro del lienzo de 100 × 100.
 */
const COSTUME_LAYERS: Record<Costume, { under?: string; over?: string }> = {
  christmas: {
    over:
      '<path d="M38 15 Q36 6 27 5 Q48 0 61 11 Z" fill="#D7263D"/>' +
      `<path d="M35 14 Q48 9 63 10 L64 17 Q49 16 36 21 Z" fill="${FACE}" stroke="#D9D4CC" stroke-width="0.8"/>` +
      `<circle cx="26.5" cy="5.5" r="5" fill="${FACE}" stroke="#D9D4CC" stroke-width="0.8"/>`,
  },
  newYear: {
    over:
      '<path d="M40 16 L50 1.5 L60 15 Z" fill="#7C5CFF"/>' +
      line('M44.4 10 L55.8 9.7', 2.4, GOLD) +
      line('M42 13.6 L58.2 13.2', 2.4, GOLD) +
      `<circle cx="50" cy="3" r="3" fill="${GOLD}"/>` +
      '<circle cx="22" cy="18" r="2" fill="#FF6B8A"/>' +
      '<circle cx="30" cy="8" r="1.6" fill="#36C5F0"/>' +
      `<circle cx="84" cy="8" r="1.8" fill="${GOLD}"/>`,
  },
  kings: {
    over:
      `<path d="M37 19 L37 7 L43.5 13 L50 3 L56.5 13 L63 7 L63 19 Z" fill="${GOLD}" stroke="#C98A12" stroke-width="1.5" stroke-linejoin="round"/>` +
      '<circle cx="50" cy="15" r="2.2" fill="#D7263D"/>' +
      '<circle cx="42" cy="16" r="1.6" fill="#2E86DE"/>' +
      '<circle cx="58" cy="16" r="1.6" fill="#2E86DE"/>',
  },
  carnival: {
    under: `<path d="M20 50 Q20 40 32 41 Q42 42 50 46 Q58 42 68 41 Q80 40 80 50 Q80 61 67 61 Q57 61 50 55 Q43 61 33 61 Q20 61 20 50 Z" fill="#8E44AD" stroke="${GOLD}" stroke-width="1.5" stroke-linejoin="round"/>`,
  },
  valentine: {
    under: heart(24, 64, 4.2, '#FF6B8A') + heart(76, 64, 4.2, '#FF6B8A'),
    over: heart(20, 14, 5, '#E63950'),
  },
  halloween: {
    over:
      '<ellipse cx="50" cy="16" rx="21" ry="4" fill="#3B2A4F"/>' +
      '<path d="M39 15 Q44 8 47 3 Q52 -1 60 1 Q54 4 61 15 Z" fill="#3B2A4F"/>' +
      '<path d="M40.5 12.2 L59.6 12.2 L60.6 15 L39.4 15 Z" fill="#F28C28"/>',
  },
};

/**
 * El cuerpo (0.55): patitas, la casa con un trazo del mismo degradado que redondea las esquinas y
 * un brillo arriba a la izquierda. Ids propios para que no choquen con otros SVG de la pantalla.
 */
function body(): string {
  return (
    '<defs>' +
    `<linearGradient id="hgBody" x1="0" y1="0" x2="0.35" y2="1"><stop offset="0" stop-color="${BODY_LIGHT}"/><stop offset="0.55" stop-color="${BODY}"/><stop offset="1" stop-color="${BODY_DARK}"/></linearGradient>` +
    '<radialGradient id="hgShine" cx="0.3" cy="0.25" r="0.5"><stop offset="0" stop-color="#FFFFFF" stop-opacity="0.45"/><stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/></radialGradient>' +
    '</defs>' +
    `<rect x="27" y="88" width="13" height="10" rx="5" fill="${BODY_DARK}"/>` +
    `<rect x="60" y="88" width="13" height="10" rx="5" fill="${BODY_DARK}"/>` +
    `<path d="${HOUSE}" fill="url(#hgBody)" stroke="url(#hgBody)" stroke-width="7" stroke-linejoin="round"/>` +
    `<path d="${HOUSE}" fill="url(#hgShine)"/>`
  );
}

/**
 * Centro visual de Hogarín (centroide de su silueta con las patitas, medido sobre el dibujo) y
 * distancia desde él hasta el punto más lejano (las esquinas de abajo y la chimenea). La caja va
 * de y 6,5 a 98, pero el peso está abajo (el tejado es estrecho): centrada por la caja, se vería
 * subida. Medido en la 0.55 rasterizando el cuerpo a 1000 px.
 */
export const HOUSE_CENTER = { x: 50.4, y: 56.5 } as const;
export const HOUSE_RADIUS = 54.9;

/** Medio lado del cuadrado que contiene todo el dibujo desde su centro visual. */
const HALF_EXTENT = 50;

const r1 = (n: number) => Math.round(n * 10) / 10;
const square = (half: number) =>
  `${r1(HOUSE_CENTER.x - half)} ${r1(HOUSE_CENTER.y - half)} ${r1(half * 2)} ${r1(half * 2)}`;

/**
 * Lienzo para meterla en un círculo (botón de Hoy, logo): centrada en su centro visual y sin
 * tocar el borde, con `margin` del radio libre (0.39.3; 0.55 con la forma nueva).
 */
export function framedViewBox(margin = 4 / 24): string {
  return square(HOUSE_RADIUS * (1 + margin));
}

/**
 * Lienzo normal: también centrada en su centro visual, con un pequeño margen en el cuadrado. Con
 * disfraz, algo más grande para que quepan el gorro o la corona (llegan a y ≈ 0).
 */
export function plainViewBox(margin = 0.06, costume = false): string {
  return square(costume ? HOUSE_CENTER.y + 1 : HALF_EXTENT * (1 + margin));
}

/**
 * La mascota completa como documento SVG, siempre centrada en su centro visual. Con `framed`,
 * para un círculo (el botón de Hoy): más margen, para no tocar el borde redondo. Con `costume`,
 * disfrazada (0.47).
 */
export function mascotSvg(
  expression: Expression = 'happy',
  blink = false,
  framed = false,
  costume: Costume | null = null,
): string {
  const viewBox = framed ? framedViewBox() : plainViewBox(undefined, costume !== null);
  const layer = costume ? COSTUME_LAYERS[costume] : {};
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}">${body()}${layer.under ?? ''}${face(expression, blink, framed)}${layer.over ?? ''}</svg>`;
}

/** Ancho / alto del lienzo de {@link mascotPeekSvg}. */
export const PEEK_RATIO = 108 / 84;

/**
 * Hogarín «asomando» por el borde de abajo (widget «Racha», 0.54): sin círculo detrás, cortada
 * por debajo de la sonrisa (y 82: el ✓ llega a 80) y con sitio arriba para el gorro del disfraz.
 */
export function mascotPeekSvg(expression: Expression, costume: Costume | null = null): string {
  const layer = costume ? COSTUME_LAYERS[costume] : {};
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-4 -2 108 84">${body()}${layer.under ?? ''}${face(expression, false, false)}${layer.over ?? ''}</svg>`;
}
