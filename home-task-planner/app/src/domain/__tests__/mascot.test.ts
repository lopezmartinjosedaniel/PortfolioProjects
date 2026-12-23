import {
  EXPRESSIONS,
  framedViewBox,
  HOUSE_CENTER,
  HOUSE_RADIUS,
  mascotSvg,
  plainViewBox,
} from '../mascot';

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
  // Patitas (0.55).
  [27, 98],
  [73, 98],
];
/** El cuerpo lleva un trazo de 7 para redondear las esquinas: crece 3,5 por cada lado. */
const STROKE = 3.5;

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
      const d = Math.hypot(px - HOUSE_CENTER.x, py - HOUSE_CENTER.y) + STROKE;
      expect(d).toBeLessThanOrEqual(HOUSE_RADIUS + 0.5);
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

describe('Hogarín modernizada (0.55)', () => {
  it('sin marco también se centra en su centro visual y cabe entera', () => {
    const [x, y, w, h] = plainViewBox().split(' ').map(Number);
    expect(w).toBe(h);
    expect(x + w / 2).toBeCloseTo(HOUSE_CENTER.x, 0);
    expect(y + h / 2).toBeCloseTo(HOUSE_CENTER.y, 0);
    for (const [px, py] of HOUSE_POINTS) {
      expect(px - STROKE).toBeGreaterThan(x);
      expect(px + STROKE).toBeLessThan(x + w);
      expect(py - STROKE).toBeGreaterThan(y);
      expect(py + STROKE).toBeLessThan(y + h);
    }
    expect(mascotSvg('happy')).toContain(`viewBox="${plainViewBox()}"`);
  });

  it('el ✓ de la boca no toca los ojos', () => {
    for (const expression of EXPRESSIONS) {
      const svg = mascotSvg(expression);
      const check = svg.match(
        /<path d="M42 71\.5 L48\.5 77\.5 L59 66\.5" stroke="#FFFFFF" stroke-width="([\d.]+)"/,
      );
      if (!check) continue;
      const mouthTop = 66.5 - Number(check[1]) / 2;
      const eyes = [
        ...svg.matchAll(
          /<ellipse cx="([\d.]+)" cy="([\d.]+)" rx="([\d.]+)" ry="([\d.]+)" fill="#FFFFFF"\/>/g,
        ),
      ];
      expect(eyes.length).toBeGreaterThan(0); // al guiñar, uno es una curva (más arriba)
      for (const [, , cy, , ry] of eyes) {
        expect(Number(cy) + Number(ry)).toBeLessThan(mouthTop - 2);
      }
    }
  });

  it('las mismas ids de degradado en todas: el dibujo es idéntico en la app y el widget', () => {
    expect(mascotSvg('happy')).toContain('url(#hgBody)');
    expect(mascotSvg('happy')).toContain('url(#hgShine)');
  });
});
