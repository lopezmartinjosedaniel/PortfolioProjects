import {
  ALL_COSTUMES,
  FESTIVAL_GREETINGS,
  FESTIVALS,
  festiveGreeting,
  type FestivalId,
} from '../festive';
import {
  iconDecor,
  iconDecorSpots,
  PLAIN_COSTUMES,
  roughlyFree,
  widgetStripSvg,
} from '../festiveDecor';
import { costumeLayers, costumeMove, mascotSvg, outlined } from '../mascot';

const only = (id: FestivalId) => ({ source: 'off' as const, festivals: new Set([id]) });

describe('segunda vuelta de disfraces (0.105, lienzo de UX 44.6)', () => {
  it('cada disfraz va anclado al tejado, a la chimenea o al borde del tejado (EN1 B)', () => {
    for (const c of ALL_COSTUMES) {
      expect(['roof', 'chimney', 'eaves']).toContain(costumeLayers(c).anchor);
    }
    // Lo que sale de la chimenea sale de dentro: su borde va delante.
    expect(costumeLayers('earth').front).toBeDefined();
    expect(mascotSvg('happy', false, false, 'earth')).toMatch(/<rect x="127" y="16"[^>]*\/><\/g>/);
  });

  it('el contorno reescribe colores sin repetir atributos (EN2 B, válido en react-native-svg)', () => {
    const svg = outlined(costumeLayers('christmas').over, '#1E5E42', 6);
    for (const tag of svg.match(/<[^>]+>/g) ?? []) {
      const names = [...tag.matchAll(/\s([a-z-]+)="/g)].map((m) => m[1]);
      expect(new Set(names).size).toBe(names.length);
    }
    expect(svg).toContain('stroke="#1E5E42"');
  });

  it('el objeto reacciona a la cara (EN3 B) y dormida no hay ambiente', () => {
    expect(costumeMove('celebrate', 'roof')).toContain('translate(0 -6)');
    expect(costumeMove('sleepy', 'chimney')).toContain('rotate(12');
    expect(costumeMove('worried', 'roof')).toContain('rotate(-7');
    expect(costumeMove('happy', 'roof')).toBe('');
    expect(costumeMove('sleepy', 'eaves')).toBe('');
    const ambient = costumeLayers('women').ambient!;
    expect(mascotSvg('happy', false, false, 'women')).toContain(ambient);
    expect(mascotSvg('sleepy', false, false, 'women')).not.toContain(ambient);
  });

  it('el icono lleva muchos adornos repartidos y ninguno encima del logo (IC5)', () => {
    for (const c of ALL_COSTUMES.filter((x) => !PLAIN_COSTUMES.has(x))) {
      const spots = iconDecorSpots(c);
      expect(spots.length).toBeGreaterThanOrEqual(30);
      for (const p of spots) expect(roughlyFree(p.x, p.y, p.s)).toBe(true);
      // Repartidos por los cuatro lados.
      expect(spots.some((p) => p.x < 300)).toBe(true);
      expect(spots.some((p) => p.x > 730)).toBe(true);
      expect(spots.some((p) => p.y > 780)).toBe(true);
      expect(iconDecor(c)).toBe(iconDecor(c));
    }
    // Ningún adorno en el centro del logo.
    expect(roughlyFree(514, 560, 10)).toBe(false);
  });

  it('la franja del widget es un SVG del ancho pedido (WG1 B)', () => {
    const svg = widgetStripSvg('christmas', 200, '#6B7670', '#FFFDF8');
    expect(svg).toContain('viewBox="0 0 200 14"');
    // Lo que no se vería sobre el fondo va en el color del cordel.
    expect(svg).not.toContain('#FFFFFF');
    expect(widgetStripSvg('halloween', 200, '#9AA6A0', '#1D2420')).not.toContain('#2A1F3D');
  });

  it('saluda con cuidado: el 8M y los días de recuerdo no se felicitan (WG1 D)', () => {
    // Cada fiesta tiene su saludo.
    for (const f of FESTIVALS) expect(FESTIVAL_GREETINGS[f.id]).toBeTruthy();
    expect(festiveGreeting('2027-03-08', only('women'))).toBe(
      '8M · Día Internacional de las Mujeres',
    );
    expect(festiveGreeting('2027-04-22', only('earth'))).toBe('Día de la Tierra');
    expect(festiveGreeting('2027-11-02', only('muertos'))).toBe('Día de Muertos');
    expect(festiveGreeting('2027-12-25', only('christmas'))).toBe('¡Felices fiestas!');
    expect(festiveGreeting('2027-03-09', only('women'))).toBeNull();
    // Un festivo del calendario se nombra tal cual.
    expect(
      festiveGreeting('2027-05-01', {
        source: 'calendar',
        holidays: [{ date: '2027-05-01', name: 'Fiesta del Trabajo' }],
        festivals: new Set(),
      }),
    ).toBe('Fiesta del Trabajo');
  });

  it('los días de reivindicación llevan solo su color, sin adornos (0.105)', () => {
    for (const c of ['women', 'earth', 'pride'] as const) {
      expect(PLAIN_COSTUMES.has(c)).toBe(true);
      expect(iconDecor(c)).toBe('');
      expect(widgetStripSvg(c, 200)).not.toContain('<path');
    }
    expect(widgetStripSvg('women', 200)).toContain('#8E44AD');
  });

  it('el antifaz deja ver los ojos, en la mascota y en el icono', () => {
    const layers = costumeLayers('carnival');
    expect(layers.under).toContain('fill-rule="evenodd"');
    expect(layers.icon?.under).toContain('fill-rule="evenodd"');
    expect(layers.icon?.under).not.toBe(layers.under);
  });
});
