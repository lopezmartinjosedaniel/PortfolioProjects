import { YEAR_CARD_COLORS } from '@/domain/yearReview';
import { MEMBER_COLORS, memberColor } from '@/domain/memberColors';

import { dynamicPalette, validTones, type Tones } from '../dynamicColor';
import { palettes } from '../theme';

/** Contraste WCAG 2.1 entre dos colores «#RRGGBB». */
function contrast(a: string, b: string) {
  const lum = (hex: string) => {
    const [r, g, bl] = [1, 3, 5].map((i) => {
      const v = parseInt(hex.slice(i, i + 2), 16) / 255;
      return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [x, y] = [lum(a), lum(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

type Key = keyof typeof palettes.light;
/** Texto sobre fondo: 4,5:1 (WCAG AA). */
const TEXT: [Key, Key][] = [
  ...(
    [
      'ink',
      'inkMuted',
      'textSecondary',
      'primary',
      'primaryDark',
      'dangerText',
      'warningText',
    ] as Key[]
  ).flatMap((fg): [Key, Key][] => [
    [fg, 'background'],
    [fg, 'surface'],
  ]),
  ['primaryDark', 'primarySoft'],
  ['ink', 'primarySoft'],
  ['inkMuted', 'primarySoft'],
  ['dangerText', 'dangerSoft'],
  ['warningText', 'warningSoft'],
  ['ink', 'vacationSoft'],
  ['surface', 'primary'],
  ['surface', 'ink'],
  ['onAccent', 'ana'],
  ['onAccent', 'luis'],
  ['onAccent', 'both'],
  ['onInkMuted', 'ink'],
  ['onInkAccent', 'ink'],
  ['ink', 'raised'],
  ['textSecondary', 'raised'],
  ['disabledText', 'disabledBg'],
  ['heroText', 'heroBg'],
  ['heroSoft', 'heroBg'],
];
/** Controles y marcas que dan información (casillas, puntos de estado, urgencia): 3:1. */
const UI: Key[] = [
  'control',
  'primary',
  'danger',
  'statusOverdue',
  'statusPending',
  'statusDone',
  'urgencyLow',
  'urgencyMid',
  'urgencyHigh',
  'urgencyOverdue',
  'vacation',
];

/** Tonos de Material You de ejemplo (como los da Android): matiz fijo y luminosidad por tono. */
function tones(hue: number, sat: number): Tones {
  const L: Record<number, number> = {
    50: 95,
    100: 90,
    200: 80,
    300: 70,
    400: 60,
    500: 50,
    600: 40,
    700: 30,
    800: 20,
    900: 10,
  };
  const out: Tones = {};
  for (const [n, l] of Object.entries(L)) {
    const a = (sat / 100) * Math.min(l / 100, 1 - l / 100);
    const f = (k: number) => {
      const kk = (k + hue / 30) % 12;
      const v = l / 100 - a * Math.max(-1, Math.min(kk - 3, 9 - kk, 1));
      return Math.round(v * 255)
        .toString(16)
        .padStart(2, '0');
    };
    out[`a1_${n}`] = `#${f(0)}${f(8)}${f(4)}`.toUpperCase();
  }
  return out;
}
const WALLPAPERS: [string, Tones][] = [
  ['azul', tones(220, 45)],
  ['atardecer', tones(18, 70)],
  ['lavanda', tones(265, 40)],
  ['amarillo', tones(55, 95)],
  ['gris', tones(0, 0)],
];

const LOOKS = (['light', 'dark', 'black'] as const).flatMap((name) => [
  [name, palettes[name] as unknown as Record<Key, string> & { badges: string[] }] as const,
  ...WALLPAPERS.map(
    ([w, t]) =>
      [
        `${name} con fondo ${w}`,
        dynamicPalette(palettes[name], t, name) as unknown as Record<Key, string> & {
          badges: string[];
        },
      ] as const,
  ),
]);

describe('colores del móvil (0.73)', () => {
  it('los tonos de ejemplo son válidos y cambian el principal', () => {
    for (const [, t] of WALLPAPERS) expect(validTones(t)).toBe(true);
    expect(dynamicPalette(palettes.light, WALLPAPERS[0][1], 'light').primary).not.toBe(
      palettes.light.primary,
    );
  });
  it('sin tonos (Android 11 o anterior) la paleta es la de siempre', () => {
    expect(dynamicPalette(palettes.light, null, 'light')).toBe(palettes.light);
    expect(dynamicPalette(palettes.dark, { a1_50: 'rojo' }, 'dark')).toBe(palettes.dark);
  });
  it('no cambian las personas, las urgencias ni los neutros', () => {
    const d = dynamicPalette(palettes.light, WALLPAPERS[1][1], 'light');
    for (const k of ['ana', 'luis', 'both', 'urgencyOverdue', 'background', 'ink'] as const)
      expect(d[k]).toBe(palettes.light[k]);
  });
});

describe.each(LOOKS)('contraste del tema %s', (label, p) => {
  const name = label.split(' ')[0] as 'light' | 'dark' | 'black';

  it.each(TEXT)('texto %s sobre %s ≥ 4,5', (fg, bg) => {
    expect(contrast(p[fg], p[bg])).toBeGreaterThanOrEqual(4.5);
  });

  it.each(UI)('%s sobre la tarjeta ≥ 3', (fg) => {
    expect(contrast(p[fg], p.surface)).toBeGreaterThanOrEqual(3);
  });

  it('la marca de estado se lee sobre su color (≥ 3)', () => {
    for (const c of [p.statusOverdue, p.statusDone, p.urgencyOverdue])
      expect(contrast(p.onStatus, c)).toBeGreaterThanOrEqual(3);
  });

  it('el texto de las insignias se lee', () => {
    for (const c of p.badges)
      expect(contrast(palettes[name].onBadge, c)).toBeGreaterThanOrEqual(4.5);
  });
});

describe('colores de las personas', () => {
  it('la inicial en blanco se lee en todos', () => {
    for (const c of MEMBER_COLORS) expect(contrast('#FFFFFF', c)).toBeGreaterThanOrEqual(4.5);
  });

  it('el rosa antiguo se pinta con el nuevo; el resto, igual', () => {
    expect(memberColor('#D946A8')).toBe('#B8318A');
    expect(memberColor('#d946a8')).toBe('#B8318A');
    expect(memberColor('#3B5BA9')).toBe('#3B5BA9');
  });
  it('las tarjetas de «Tu año en casa» se leen (≥ 4,5)', () => {
    for (const { bg, fg } of YEAR_CARD_COLORS) expect(contrast(bg, fg)).toBeGreaterThanOrEqual(4.5);
  });
});
