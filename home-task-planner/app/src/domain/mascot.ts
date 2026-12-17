/**
 * Hogarín, la mascota (HU14.2), como SVG en texto: lo dibujan igual la app (`ui/Mascot`) y el
 * widget de la pantalla de inicio (0.38), que no puede usar componentes de react-native-svg.
 */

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
const BODY = '#2E7D5B';
const FACE = '#FFFFFF';
const PUPIL = '#1C2321';
const CHEEK = '#F29E8E';

/** La casa del logo, con chimenea, en un lienzo de 100 × 100. */
const HOUSE =
  'M50 10 C47.5 10 45.6 11 43.8 12.5 L12.5 38.5 C10 40.6 9 43 9 46.2 L9 84 C9 88.5 11.5 91 16 91 L84 91 C88.5 91 91 88.5 91 84 L91 46.2 C91 43 90 40.6 87.5 38.5 L75 28.2 L75 16 C75 14.4 74.1 13.5 72.5 13.5 L66.5 13.5 C64.9 13.5 64 14.4 64 16 L64 19.1 L56.2 12.5 C54.4 11 52.5 10 50 10 Z';

/** El ✓ del logo como boca. */
const CHECK = 'M40 69 L47.5 76 L60 63';

type Eye = 'open' | 'closed' | 'happy' | 'big' | 'look-up';

const line = (d: string, width: number, color = FACE) =>
  `<path d="${d}" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`;

function eyeShape(x: number, kind: Eye): string {
  const y = 52;
  if (kind === 'closed') return line(`M${x - 6} ${y} Q${x} ${y + 4} ${x + 6} ${y}`, 3);
  if (kind === 'happy') return line(`M${x - 6} ${y + 2} Q${x} ${y - 5} ${x + 6} ${y + 2}`, 3.2);
  const r = kind === 'big' ? 7.5 : 6.2;
  const dx = kind === 'look-up' ? 1.6 : 0;
  const dy = kind === 'look-up' ? -2 : 0.6;
  return (
    `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r + 0.8}" fill="${FACE}"/>` +
    `<circle cx="${x + dx}" cy="${y + dy}" r="${kind === 'big' ? 3.2 : 3}" fill="${PUPIL}"/>` +
    `<circle cx="${x + dx + 1.1}" cy="${y + dy - 1.2}" r="1" fill="${FACE}"/>`
  );
}

/**
 * Cejas. `tilt` > 0 sube el lado de dentro (preocupada); < 0 lo baja (decidida). `lift` sube las
 * dos y `raiseRight` solo la derecha (pensativa).
 */
function brows({ tilt = 0, lift = 0, raiseRight = 0 } = {}): string {
  const base = 40 - lift;
  const brow = (x: number, innerOnRight: boolean, up: number) => {
    const y = base - up;
    const inner = y - tilt;
    const outer = y + tilt * 0.4;
    const [l, r] = innerOnRight ? [outer, inner] : [inner, outer];
    return line(`M${x - 6} ${l} Q${x} ${Math.min(l, r) - 2.5} ${x + 6} ${r}`, 2.8);
  };
  return brow(37, true, 0) + brow(63, false, raiseRight);
}

const mouth = () => line(CHECK, 5);

function face(expression: Expression, blink: boolean, framed = false): string {
  const eye = (kind: Eye): Eye =>
    blink && kind !== 'happy' && kind !== 'closed' ? 'closed' : kind;
  switch (expression) {
    case 'celebrate':
      return (
        brows({ lift: 3 }) +
        eyeShape(37, 'happy') +
        eyeShape(63, 'happy') +
        `<path d="M36 62 Q50 82 64 62 Z" fill="${PUPIL}" stroke="${FACE}" stroke-width="2.5" stroke-linejoin="round"/>` +
        line('M43 70 Q50 75 57 70', 3, CHEEK) +
        `<circle cx="26" cy="62" r="3.5" fill="${CHEEK}" opacity="0.8"/>` +
        `<circle cx="74" cy="62" r="3.5" fill="${CHEEK}" opacity="0.8"/>`
      );
    case 'wink':
      return (
        brows({ lift: 1, raiseRight: 1.5 }) +
        eyeShape(37, eye('open')) +
        eyeShape(63, 'happy') +
        mouth()
      );
    case 'worried':
      return (
        brows({ tilt: 4, lift: 1 }) +
        eyeShape(37, eye('open')) +
        eyeShape(63, eye('open')) +
        line('M40 70 Q45 66.5 50 70 Q55 73.5 60 70', 3)
      );
    case 'thinking':
      return (
        brows({ raiseRight: 5 }) +
        eyeShape(37, eye('look-up')) +
        eyeShape(63, eye('look-up')) +
        line('M44 70 L58 68', 3)
      );
    case 'surprised':
      return (
        brows({ lift: 5 }) +
        eyeShape(37, eye('big')) +
        eyeShape(63, eye('big')) +
        `<ellipse cx="50" cy="70" rx="5" ry="6" fill="${PUPIL}" stroke="${FACE}" stroke-width="2.5"/>`
      );
    case 'sleepy':
      // Las «z» como trazos: el widget no tiene fuentes para texto dentro del SVG.
      return (
        brows({ lift: -1 }) +
        eyeShape(37, 'closed') +
        eyeShape(63, 'closed') +
        line('M46 70 Q50 72 54 70', 3) +
        // Enmarcada en un círculo, las «z» se saldrían: bastan los ojos cerrados.
        (framed
          ? ''
          : line('M80 14 L87 14 L80 22 L87 22', 2.4, BODY) +
            line('M90 4 L95 4 L90 10 L95 10', 2, BODY))
      );
    case 'happy':
    default:
      return brows() + eyeShape(37, eye('open')) + eyeShape(63, eye('open')) + mouth();
  }
}

/**
 * Centro visual de la casa (centroide de su silueta) y distancia desde él hasta lo más
 * lejano (las esquinas de abajo y la chimenea). La caja va de y 10 a 91, pero el peso está
 * abajo (el tejado es estrecho): centrada por la caja, se ve subida.
 */
export const HOUSE_CENTER = { x: 50.4, y: 56.2 } as const;
export const HOUSE_RADIUS = 51.3;

/** Lienzo para meterla en un círculo: centrada en su centro visual y con margen (0.39.3). */
export function framedViewBox(margin = 4 / 24): string {
  const half = HOUSE_RADIUS * (1 + margin);
  const r = (n: number) => Math.round(n * 10) / 10;
  return `${r(HOUSE_CENTER.x - half)} ${r(HOUSE_CENTER.y - half)} ${r(half * 2)} ${r(half * 2)}`;
}

/**
 * La mascota completa como documento SVG. Con `framed`, para un círculo (el botón de Hoy):
 * su centro visual en el centro y sin tocar el borde.
 */
export function mascotSvg(expression: Expression = 'happy', blink = false, framed = false): string {
  const viewBox = framed ? framedViewBox() : '0 0 100 100';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}"><path d="${HOUSE}" fill="${BODY}"/>${face(expression, blink, framed)}</svg>`;
}
