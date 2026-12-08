import { palettes, resolveScheme } from '../theme';

describe('tema', () => {
  it('«Automático» sigue al sistema; claro u oscuro lo fijan', () => {
    expect(resolveScheme('auto', 'dark')).toBe('dark');
    expect(resolveScheme('auto', 'light')).toBe('light');
    expect(resolveScheme('auto', null)).toBe('light');
    expect(resolveScheme('light', 'dark')).toBe('light');
    expect(resolveScheme('dark', 'light')).toBe('dark');
  });

  it('las dos paletas tienen los mismos colores', () => {
    expect(Object.keys(palettes.dark).sort()).toEqual(Object.keys(palettes.light).sort());
    expect(palettes.dark.shades).toHaveLength(palettes.light.shades.length);
  });

  // Contraste WCAG del texto principal y secundario sobre el fondo y las tarjetas.
  const lum = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
    const f = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  };
  const contrast = (a: string, b: string) => {
    const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m);
    return (x + 0.05) / (y + 0.05);
  };

  it.each(['light', 'dark'] as const)('el texto se lee bien en el tema %s (≥ 4,5:1)', (name) => {
    const p = palettes[name];
    for (const bg of [p.background, p.surface]) {
      for (const fg of [p.ink, p.inkMuted, p.textSecondary, p.primaryDark, p.danger]) {
        expect(contrast(fg, bg)).toBeGreaterThanOrEqual(4.5);
      }
    }
    // Botón principal: texto `surface` sobre `primary`.
    expect(contrast(p.surface, p.primary)).toBeGreaterThanOrEqual(4.5);
    // Insignias de logros: el número sobre cada color.
    for (const b of p.badges) expect(contrast(p.onBadge, b)).toBeGreaterThanOrEqual(4.5);
  });
});
