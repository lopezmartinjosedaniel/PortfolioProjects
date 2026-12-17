import {
  ALL_DONE_WINDOW_MS,
  burstOrigin,
  confetti,
  CONFETTI_COLORS,
  justFinished,
  MAX_MS,
  PIECES,
  seeded,
  TOUCH_TTL_MS,
  trajectory,
  type BurstKind,
} from '../confetti';

const screen = { width: 400, height: 800 };
const kinds: BurstKind[] = ['done', 'allDone', 'routine', 'trophy'];

describe('confetti', () => {
  it.each(kinds)('%s: cuántas piezas, colores válidos y acaba a tiempo', (kind) => {
    const pieces = confetti(kind, screen, null, seeded(7));
    expect(pieces).toHaveLength(PIECES[kind]);
    for (const p of pieces) {
      expect(p.color).toBeGreaterThanOrEqual(0);
      expect(p.color).toBeLessThan(CONFETTI_COLORS.length);
      expect(p.delay).toBeGreaterThanOrEqual(0);
      expect(p.delay + p.duration).toBeLessThanOrEqual(MAX_MS[kind]);
      if (p.round) expect(p.width).toBe(p.height);
    }
  });

  it('la tarea hecha sale del toque, sube en arco y acaba cayendo', () => {
    const pieces = confetti('done', screen, { x: 40, y: 300 }, seeded(3));
    for (const p of pieces) {
      expect(p).toMatchObject({ x: 40, y: 300 });
      expect(p.lift).toBeLessThan(0);
      expect(p.dy).toBeGreaterThan(0);
    }
  });

  it('la lluvia cae desde arriba por todo el ancho, hasta salir de la pantalla', () => {
    const pieces = confetti('allDone', screen, null, seeded(11));
    const xs = pieces.map((p) => p.x);
    expect(Math.min(...xs)).toBeLessThan(100);
    expect(Math.max(...xs)).toBeGreaterThan(300);
    for (const p of pieces) {
      expect(p.y).toBeLessThan(0);
      expect(p.y + p.dy).toBeGreaterThan(screen.height);
      expect(p.lift).toBe(0);
    }
  });

  it('el logro es dorado', () => {
    const colors = new Set(confetti('trophy', screen, null, seeded(5)).map((p) => p.color));
    expect([...colors].every((c) => [1, 2, 3].includes(c))).toBe(true);
  });

  it('se repite con la misma semilla', () => {
    expect(confetti('done', screen, null, seeded(9))).toEqual(
      confetti('done', screen, null, seeded(9)),
    );
  });
});

describe('desde dónde y cuándo', () => {
  it('usa el último toque solo si es reciente', () => {
    const touch = { x: 10, y: 20, at: 1000 };
    expect(burstOrigin(touch, 1000 + TOUCH_TTL_MS)).toEqual({ x: 10, y: 20 });
    expect(burstOrigin(touch, 1001 + TOUCH_TTL_MS)).toBeNull();
    expect(burstOrigin(null, 0)).toBeNull();
  });

  it('la lluvia de «todo hecho» solo si acabas de marcar algo', () => {
    expect(justFinished(null, 5000)).toBe(false);
    expect(justFinished(1000, 1000 + ALL_DONE_WINDOW_MS)).toBe(true);
    expect(justFinished(1000, 1001 + ALL_DONE_WINDOW_MS)).toBe(false);
  });
});

describe('trayectoria', () => {
  it('el estallido sube hasta lift al 30 % y acaba en dy; la lluvia es recta', () => {
    const [p] = confetti('done', screen, { x: 200, y: 400 }, seeded(2));
    const { inputRange, x, y: outputRange } = trajectory(p);
    expect(x.at(-1)).toBeCloseTo(p.dx);
    // Se abre deprisa: al 30 % ya lleva más de la mitad del recorrido lateral.
    expect(Math.abs(x[inputRange.indexOf(0.3)])).toBeGreaterThan(Math.abs(p.dx) / 2);
    expect(outputRange[0]).toBeCloseTo(0);
    expect(outputRange[inputRange.indexOf(0.3)]).toBeCloseTo(p.lift);
    expect(outputRange.at(-1)).toBeCloseTo(p.dy);
    expect(Math.min(...outputRange)).toBeCloseTo(p.lift);
    const [r] = confetti('allDone', screen, null, seeded(2));
    expect(trajectory(r)).toEqual({ inputRange: [0, 1], x: [0, r.dx], y: [0, r.dy] });
  });

  it('desde el ✓ de la izquierda, el abanico se inclina hacia el centro', () => {
    const pieces = confetti('done', screen, { x: 30, y: 400 }, seeded(8));
    const right = pieces.filter((p) => p.dx > 0).length;
    expect(right).toBeGreaterThan(pieces.length * 0.6);
  });
});
