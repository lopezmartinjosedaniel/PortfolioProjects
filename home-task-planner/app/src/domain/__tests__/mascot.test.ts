import {
  EXPRESSIONS,
  framedViewBox,
  HOUSE_CENTER,
  HOUSE_RADIUS,
  MASCOT_COLORS,
  mascotPeekSvg,
  mascotSvg,
  MOUTH_CHECK,
  outlineFor,
  parseMascotColor,
  plainViewBox,
  type MascotProp,
} from '../mascot';

/*
 * Puntos más alejados del dibujo (0.74), ya en el lienzo de 100 (el de 200 a la mitad) y con el
 * grosor de su trazo: tejado, chimenea, patitas y puntas de los brazos en todas las poses.
 */
const EXTREMES = [
  [50, 3], // pico del tejado con su contorno
  [6, 44], // aleros
  [94, 44],
  [77, 9], // chimenea
  [25, 100], // patitas
  [75, 100],
  [-2, 35], // brazos arriba
  [102, 35],
  [102, 80], // brazos abajo
  [-2, 80],
];

const box = (vb: string) => vb.split(' ').map(Number);

describe('Hogarín enmarcada en un círculo', () => {
  it('el lienzo se centra en el centro visual de la casa', () => {
    const [x, y, w, h] = box(framedViewBox());
    expect(w).toBe(h);
    expect(x + w / 2).toBeCloseTo(HOUSE_CENTER.x, 0);
    expect(y + h / 2).toBeCloseTo(HOUSE_CENTER.y, 0);
  });

  it('ningún punto toca el borde del círculo', () => {
    const [, , w] = box(framedViewBox());
    for (const [px, py] of EXTREMES) {
      const d = Math.hypot(px - HOUSE_CENTER.x, py - HOUSE_CENTER.y);
      expect(d).toBeLessThanOrEqual(HOUSE_RADIUS);
      expect(d).toBeLessThan((w / 2) * 0.95);
    }
  });

  it('enmarcada, sin lo que sale por fuera (confeti, «z», burbujas)', () => {
    expect(mascotSvg('sleepy')).toContain('M164 22');
    expect(mascotSvg('sleepy', false, true)).not.toContain('M164 22');
    expect(mascotSvg('celebrate', false, true)).not.toContain('#F2B632');
    expect(mascotSvg('happy', false, true)).toContain(`viewBox="${framedViewBox()}"`);
  });
});

describe('Hogarín híbrida (0.74)', () => {
  it('sin marco se centra en su centro visual y cabe entera', () => {
    const [x, y, w, h] = box(plainViewBox());
    expect(w).toBe(h);
    expect(x + w / 2).toBeCloseTo(HOUSE_CENTER.x, 0);
    expect(y + h / 2).toBeCloseTo(HOUSE_CENTER.y, 0);
    for (const [px, py] of EXTREMES) {
      expect(px).toBeGreaterThan(x);
      expect(px).toBeLessThan(x + w);
      expect(py).toBeGreaterThan(y);
      expect(py).toBeLessThan(y + h);
    }
  });

  it('todas las caras salen al mismo tamaño (el mismo lienzo)', () => {
    for (const expression of EXPRESSIONS)
      expect(mascotSvg(expression)).toContain(`viewBox="${plainViewBox()}"`);
  });

  it('el ✓ de la boca, más pequeño, no toca los ojos', () => {
    // Ojos: centro y 106, radio 22 más medio contorno (2). El ✓ sube hasta y 136 con trazo 8.
    const top = Math.min(...MOUTH_CHECK.match(/\d+ (\d+)/g)!.map((p) => Number(p.split(' ')[1])));
    expect(top - 4).toBeGreaterThan(106 + 22 + 2);
    expect(mascotSvg('happy')).toContain(MOUTH_CHECK);
  });

  it('se dibuja en el lienzo de 200 reducido a la mitad, igual en la app y el widget', () => {
    expect(mascotSvg('happy')).toContain('<g transform="scale(0.5)">');
    expect(mascotPeekSvg('happy')).toContain('<g transform="scale(0.5)">');
  });

  it('parpadea cerrando los ojos abiertos', () => {
    const open = mascotSvg('happy');
    const shut = mascotSvg('happy', true);
    expect(open).toContain('r="22"');
    expect(shut).not.toContain('r="22"');
  });
});

describe('Contorno (0.74, MS2)', () => {
  it('más grueso en tamaños pequeños', () => {
    expect(outlineFor(24)).toBeGreaterThan(outlineFor(96));
    const thin = mascotSvg('happy');
    const thick = mascotSvg('happy', false, false, null, { outline: outlineFor(24) });
    expect(thick).not.toBe(thin);
  });
});

describe('Colores y poses (0.74)', () => {
  it('seis colores; verde por defecto y ante valores raros', () => {
    expect(MASCOT_COLORS.map((c) => c.key)).toEqual([
      'verde',
      'menta',
      'salvia',
      'cielo',
      'coral',
      'violeta',
    ]);
    expect(parseMascotColor(null)).toBe('verde');
    expect(parseMascotColor('morado')).toBe('verde');
    expect(parseMascotColor('coral')).toBe('coral');
    expect(mascotSvg('happy')).toContain('#3BAE7C');
    expect(mascotSvg('happy', false, false, null, { color: 'coral' })).toContain('#F27E6B');
    expect(mascotSvg('happy', false, false, null, { color: 'coral' })).not.toContain('#3BAE7C');
  });

  it('cada objeto se dibuja y agranda el lienzo para que quepa', () => {
    const props: MascotProp[] = ['broom', 'wateringCan', 'chefHat', 'gloves', 'basket'];
    const plain = mascotSvg('celebrate');
    for (const prop of props) {
      const svg = mascotSvg('celebrate', false, false, null, { prop });
      expect(svg).not.toBe(plain);
      expect(svg).not.toContain(`viewBox="${plainViewBox()}"`);
    }
  });
});
