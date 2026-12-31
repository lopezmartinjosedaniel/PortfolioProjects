import { ALL_COSTUMES } from '../festive';
import { INTL_DAY_IDS, type IntlDayId } from '../intlDays';
import {
  costumeLayers,
  COSTUME_ICON_BACKGROUND,
  framedViewBox,
  mascotPeekSvg,
  mascotPoint,
  mascotSvg,
  plainViewBox,
} from '../mascot';

/** Coordenadas «y» de todo lo que dibuja un trozo de SVG (aproximado: números tras y=, cy= y M/L/Q). */
function minY(svg: string): number {
  const ys = [...svg.matchAll(/\b(?:cy|y)="(-?[\d.]+)"/g)].map((m) => Number(m[1]));
  return Math.min(...ys, 999);
}

describe('disfraces de la 0.105 (lienzo de UX 44)', () => {
  it('los 18 disfraces de fiesta tienen objeto arriba y un toque de ambiente (DF5 A, DF3 B)', () => {
    for (const c of ALL_COSTUMES.filter((x) => !INTL_DAY_IDS.includes(x as IntlDayId))) {
      const layers = costumeLayers(c);
      expect(layers.over).toBeTruthy();
      expect(layers.ambient).toBeTruthy();
    }
  });

  it('con disfraz el lienzo es más grande que con objeto en la mano (DF2 A)', () => {
    const size = (v: string) => Number(v.split(' ')[2]);
    expect(size(plainViewBox(undefined, 'costume'))).toBeGreaterThan(
      size(plainViewBox(undefined, true)),
    );
    expect(mascotSvg('happy', false, false, 'christmas')).toContain(
      `viewBox="${plainViewBox(undefined, 'costume')}"`,
    );
    // El objeto en la mano sigue con su lienzo de siempre.
    expect(mascotSvg('happy', false, false, null, { prop: 'broom' })).toContain(
      `viewBox="${plainViewBox(undefined, true)}"`,
    );
  });

  it('los objetos caben en el lienzo, también en el botón redondo y en el widget', () => {
    const [, top] = plainViewBox(undefined, 'costume').split(' ').map(Number);
    const [, framedTop] = framedViewBox(undefined, true).split(' ').map(Number);
    for (const c of ALL_COSTUMES) {
      const y = minY(costumeLayers(c).over ?? '') / 2;
      expect(y).toBeGreaterThanOrEqual(top);
      expect(y).toBeGreaterThanOrEqual(framedTop);
    }
    expect(mascotPeekSvg('happy', 'christmas')).toContain('viewBox="-15.7 -27 131.4 111"');
    expect(mascotPeekSvg('happy')).toContain('viewBox="-8 -14 116 98"');
  });

  it('el botón redondo no lleva el ambiente, que quedaría fuera del círculo', () => {
    const ambient = costumeLayers('christmas').ambient ?? '';
    expect(mascotSvg('happy', false, false, 'christmas')).toContain(ambient);
    expect(mascotSvg('happy', false, true, 'christmas')).not.toContain(ambient);
  });

  it('los puntos animados se recolocan con el lienzo del disfraz', () => {
    expect(mascotPoint(143, 22, 'costume')).not.toEqual(mascotPoint(143, 22));
  });

  it('cada fiesta tiene su fondo para el icono (DF4 B)', () => {
    for (const c of ALL_COSTUMES) {
      const stops = COSTUME_ICON_BACKGROUND[c];
      expect(stops.length).toBeGreaterThanOrEqual(2);
      for (const color of stops) expect(color).toMatch(/^#[0-9A-F]{6}$/);
    }
  });
});
