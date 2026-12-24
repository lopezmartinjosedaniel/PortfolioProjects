import { YEAR_CARD_COLORS } from '@/domain/yearReview';
import { MEMBER_COLORS, memberColor } from '@/domain/memberColors';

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

describe.each(['light', 'dark', 'black'] as const)('contraste del tema %s', (name) => {
  const p = palettes[name] as unknown as Record<Key, string> & { badges: string[] };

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
