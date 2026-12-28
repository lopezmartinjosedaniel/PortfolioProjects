import { WORDMARK_CHECK, WORDMARK_CHECK_STROKE, WORDMARK_VIEWBOX, wordmarkSvg } from '../wordmark';

/** Palo de la ı en «Hogarın» (Nunito Black, 1000 por em) y su altura (la x). */
const STEM_X = 3157;
const X_HEIGHT = 501;

const points = WORDMARK_CHECK.match(/-?\d+ -?\d+/g)!.map((p) => p.split(' ').map(Number));

describe('Nombre con el ✓ en la í (0.74.1)', () => {
  it('el vértice del ✓ queda alineado con el centro del palo de la ı', () => {
    // El vértice es el punto más bajo del ✓.
    const [vx] = points.reduce((a, b) => (b[1] > a[1] ? b : a));
    expect(Math.abs(vx - STEM_X)).toBeLessThanOrEqual(2);
  });

  it('y separado de la letra (al menos una décima de em de aire)', () => {
    const lowest = Math.max(...points.map(([, y]) => y)) + WORDMARK_CHECK_STROKE / 2;
    expect(-X_HEIGHT - lowest).toBeGreaterThanOrEqual(100);
  });

  it('cabe entero en el lienzo', () => {
    const [, y] = WORDMARK_VIEWBOX.split(' ').map(Number);
    const highest = Math.min(...points.map(([, py]) => py)) - WORDMARK_CHECK_STROKE / 2;
    expect(highest).toBeGreaterThan(y);
    expect(wordmarkSvg('#000')).toContain(`viewBox="${WORDMARK_VIEWBOX}"`);
  });
});
