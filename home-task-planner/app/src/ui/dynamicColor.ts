/**
 * Colores del móvil (0.73, lienzo 11.4): la familia del verde de Hogarín se cambia por los
 * tonos de Material You del fondo de pantalla. No cambian la mascota, los colores de cada
 * persona, los de urgencia ni los neutros. Cada color se oscurece o aclara hasta llegar al
 * contraste de la paleta original (WCAG AA).
 */
type Hex = `#${string}`;
export type Tones = Record<string, string>;
export type ColorSource = 'hogarin' | 'movil';
export const COLOR_KEY = 'hogarin.color';

const TONE_KEYS = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900].map((n) => `a1_${n}`);

export function readColorSource(): ColorSource {
  try {
    return globalThis.localStorage?.getItem(COLOR_KEY) === 'movil' ? 'movil' : 'hogarin';
  } catch {
    return 'hogarin';
  }
}

export function validTones(t: Tones | null | undefined): t is Tones {
  return !!t && TONE_KEYS.every((k) => /^#[0-9A-Fa-f]{6}$/.test(t[k] ?? ''));
}

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a: string, b: string): number {
  const [x, y] = [luminance(a), luminance(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

function mix(hex: string, to: '#000000' | '#FFFFFF', t: number): Hex {
  const parts = [1, 3, 5].map((i) => {
    const a = parseInt(hex.slice(i, i + 2), 16);
    const b = parseInt(to.slice(i, i + 2), 16);
    return Math.round(a + (b - a) * t)
      .toString(16)
      .padStart(2, '0');
  });
  return `#${parts.join('').toUpperCase()}`;
}

/** Mueve `color` hacia negro o blanco hasta tener `min` de contraste con todos los `others`. */
function fit(color: string, others: string[], min: number, toward: 'darker' | 'lighter'): Hex {
  const target = toward === 'darker' ? '#000000' : '#FFFFFF';
  for (let t = 0; t <= 1.0001; t += 0.04) {
    const c = mix(color, target, Math.min(t, 1));
    if (others.every((o) => contrast(c, o) >= min)) return c;
  }
  return mix(color, target, 1);
}

type Look = 'light' | 'dark' | 'black';

/** Paleta con los tonos del móvil; si los tonos no son válidos, la de siempre. */
export function dynamicPalette<P extends Record<string, unknown>>(
  base: P,
  tones: Tones | null | undefined,
  look: Look,
): P {
  if (!validTones(tones)) return base;
  const a = (n: number) => tones[`a1_${n}`] as Hex;
  const p = base as unknown as Record<string, string>;
  const out: Record<string, unknown> = { ...base };
  const light = look === 'light';
  const surfaces = [p.background, p.surface];

  if (light) {
    out.primarySoft = fit(a(50), [p.ink, p.inkMuted], 4.5, 'lighter');
    out.primary = fit(a(600), [...surfaces], 4.5, 'darker');
    out.primaryDark = fit(a(700), [...surfaces, out.primarySoft as string], 4.5, 'darker');
    out.leaf = fit(a(400), [p.surface], 3, 'darker');
    out.shades = [a(50), a(100), a(300), a(500), a(700)];
    out.heroBg = fit(a(700), [p.heroText], 4.5, 'darker');
    out.heroSoft = fit(a(100), [out.heroBg as string], 4.5, 'lighter');
    out.heroRing = a(200);
    out.heroTrack = `${a(400)}59`;
    out.onInkAccent = fit(a(200), [p.ink], 4.5, 'lighter');
  } else {
    const deep = look === 'black' ? mix(a(900), '#000000', 0.4) : a(900);
    out.primarySoft = fit(deep, [p.ink, p.inkMuted], 4.5, 'darker');
    out.primary = fit(a(200), [...surfaces], 4.5, 'lighter');
    out.primaryDark = fit(a(100), [...surfaces, out.primarySoft as string], 4.5, 'lighter');
    out.leaf = fit(a(300), [p.surface], 3, 'lighter');
    out.shades = [deep, a(800), a(600), a(400), a(200)];
    out.heroBg = fit(deep, [p.heroText], 4.5, 'darker');
    out.heroSoft = fit(a(100), [out.heroBg as string], 4.5, 'lighter');
    out.heroRing = a(200);
    out.heroTrack = a(700);
    out.onInkAccent = fit(a(700), [p.ink], 4.5, 'darker');
  }
  // El texto de los botones (color de la tarjeta) sobre el principal también se tiene que leer.
  out.primary = fit(out.primary as string, [...surfaces], 4.5, light ? 'darker' : 'lighter');
  return out as P;
}
