import { framedViewBox, HOUSE_CENTER, HOUSE_RADIUS, mascotSvg } from '../mascot';

// Vértices de la silueta de la casa (sin los redondeos), en el lienzo de 100 × 100.
const HOUSE_POINTS = [
  [50, 10],
  [43.8, 12.5],
  [12.5, 38.5],
  [9, 46.2],
  [9, 84],
  [16, 91],
  [84, 91],
  [91, 84],
  [91, 46.2],
  [87.5, 38.5],
  [75, 28.2],
  [75, 16],
  [72.5, 13.5],
  [66.5, 13.5],
  [64, 16],
  [64, 19.1],
  [56.2, 12.5],
];

describe('Hogarín enmarcada en un círculo (0.39.3)', () => {
  it('el lienzo se centra en el centro visual de la casa', () => {
    const [x, y, w, h] = framedViewBox().split(' ').map(Number);
    expect(w).toBe(h);
    expect(x + w / 2).toBeCloseTo(HOUSE_CENTER.x, 0);
    expect(y + h / 2).toBeCloseTo(HOUSE_CENTER.y, 0);
  });

  it('ningún punto de la casa toca el borde del círculo', () => {
    const [, , w] = framedViewBox().split(' ').map(Number);
    const radius = w / 2;
    for (const [px, py] of HOUSE_POINTS) {
      const d = Math.hypot(px - HOUSE_CENTER.x, py - HOUSE_CENTER.y);
      expect(d).toBeLessThanOrEqual(HOUSE_RADIUS);
      // Margen: al menos un 10 % del radio libre.
      expect(d).toBeLessThan(radius * 0.9);
    }
  });

  it('dormida y enmarcada, sin las «z» que se saldrían', () => {
    expect(mascotSvg('sleepy')).toContain('M90 4');
    expect(mascotSvg('sleepy', false, true)).not.toContain('M90 4');
    expect(mascotSvg('happy', false, true)).toContain(`viewBox="${framedViewBox()}"`);
  });
});
