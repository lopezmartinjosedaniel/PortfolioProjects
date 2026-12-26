import {
  ACCENT,
  ALL_DONE_WINDOW_MS,
  burstOrigin,
  confetti,
  CONFETTI_COLORS,
  confettiPalette,
  flutter,
  justFinished,
  MAX_MS,
  PIECES,
  seeded,
  TOUCH_TTL_MS,
  trajectory,
  TROPHY_DELAY_MS,
  type BurstKind,
} from '../confetti';
import { PALETTE } from '../mascot';

const screen = { width: 400, height: 800 };
const kinds: BurstKind[] = ['done', 'allDone', 'routine', 'trophy', 'streak'];

describe('confetti', () => {
  it.each(kinds)('%s: cuántas piezas, colores válidos y acaba a tiempo', (kind) => {
    const pieces = confetti(kind, screen, null, seeded(7));
    expect(pieces).toHaveLength(PIECES[kind]);
    for (const p of pieces) {
      expect(p.color).toBeGreaterThanOrEqual(0);
      expect(p.color).toBeLessThanOrEqual(ACCENT);
      expect(p.delay).toBeGreaterThanOrEqual(0);
      expect(p.delay + p.duration).toBeLessThanOrEqual(MAX_MS[kind]);
      if (p.shape !== 'strip') expect(p.width).toBe(p.height);
      if (p.shape === 'dot') expect(p.flip).toBe(0);
    }
  });

  it('cada color lleva su contorno y el último es el de Hogarín', () => {
    for (const c of CONFETTI_COLORS) expect(c.deep).toMatch(/^#[0-9A-F]{6}$/);
    const palette = confettiPalette(PALETTE.coral);
    expect(palette).toHaveLength(ACCENT + 1);
    expect(palette[ACCENT]).toEqual({ fill: PALETTE.coral.body, deep: PALETTE.coral.deep });
  });

  it('la tarea hecha mezcla tiras, puntos, ✓ y estrellas, con bastante color de Hogarín', () => {
    const pieces = Array.from({ length: 5 }, (_, i) =>
      confetti('done', screen, null, seeded(i + 1)),
    ).flat();
    const shapes = new Set(pieces.map((p) => p.shape));
    expect([...shapes].sort()).toEqual(['check', 'dot', 'star', 'strip']);
    const accent = pieces.filter((p) => p.color === ACCENT).length / pieces.length;
    expect(accent).toBeGreaterThan(0.15);
    expect(accent).toBeLessThan(0.45);
  });

  it('la tarea hecha sale del toque, sube en arco y acaba cayendo', () => {
    const pieces = confetti('done', screen, { x: 40, y: 300 }, seeded(3));
    for (const p of pieces) {
      expect(p).toMatchObject({ x: 40, y: 300 });
      expect(p.lift).toBeLessThan(0);
      expect(p.dy).toBeGreaterThan(0);
    }
  });

  it('todo hecho: dos cañones desde las esquinas de abajo y luego lluvia', () => {
    const pieces = confetti('allDone', screen, null, seeded(11));
    const cannons = pieces.filter((p) => p.lift !== 0);
    expect(cannons).toHaveLength(60);
    expect(cannons.filter((p) => p.x < 0 && p.dx > 0)).toHaveLength(30);
    expect(cannons.filter((p) => p.x > screen.width && p.dx < 0)).toHaveLength(30);
    for (const p of cannons) {
      expect(p.y).toBeGreaterThan(screen.height - 40);
      expect(p.lift).toBeLessThan(-screen.height * 0.4);
    }
    const rain = pieces.filter((p) => p.lift === 0);
    expect(rain.length).toBe(PIECES.allDone - 60);
    // La lluvia llega cuando los cañones ya han subido.
    expect(Math.min(...rain.map((p) => p.delay))).toBeGreaterThanOrEqual(500);
  });

  it('la rutina llueve desde arriba por todo el ancho, hasta salir de la pantalla', () => {
    const pieces = confetti('routine', screen, null, seeded(11));
    const xs = pieces.map((p) => p.x);
    expect(Math.min(...xs)).toBeLessThan(100);
    expect(Math.max(...xs)).toBeGreaterThan(300);
    for (const p of pieces) {
      expect(p.y).toBeLessThan(0);
      expect(p.y + p.dy).toBeGreaterThan(screen.height);
      expect(p.lift).toBe(0);
    }
  });

  it('el logro es dorado y cae cuando el aviso ya ha bajado', () => {
    const pieces = confetti('trophy', screen, null, seeded(5));
    expect(new Set(pieces.map((p) => p.color))).toEqual(new Set([2, 7, 3, 6]));
    for (const p of pieces) expect(p.delay).toBeGreaterThanOrEqual(TROPHY_DELAY_MS);
  });

  it('las chispas de la racha salen de la llama: puntos de fuego', () => {
    const pieces = confetti('streak', screen, { x: 330, y: 120 }, seeded(4));
    for (const p of pieces) {
      expect(p).toMatchObject({ x: 330, y: 120, shape: 'dot' });
      expect([8, 2, 9]).toContain(p.color);
      expect(p.lift).toBeLessThan(0);
    }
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
    const [r] = confetti('routine', screen, null, seeded(2));
    const rain = trajectory(r);
    expect(rain.x[0]).toBeCloseTo(0);
    expect(rain.x.at(-1)).toBeCloseTo(r.dx);
    expect(rain.y).toEqual(rain.inputRange.map((t) => r.dy * t));
  });

  it('al caer, las tiras se mecen pero acaban en su sitio', () => {
    const p = confetti('done', screen, { x: 200, y: 400 }, seeded(6)).find((q) => q.sway !== 0)!;
    const { inputRange, x } = trajectory(p);
    const straight = inputRange.map((t) => p.dx * (1 - (1 - t) ** 3));
    expect(x.some((v, i) => Math.abs(v - straight[i]) > 1)).toBe(true);
    expect(x.at(-1)).toBeCloseTo(p.dx);
    expect(x[inputRange.indexOf(0.3)]).toBeCloseTo(straight[inputRange.indexOf(0.3)]);
  });

  it('frena con el aire: cae más despacio que en caída libre', () => {
    const [p] = confetti('done', screen, { x: 200, y: 400 }, seeded(2));
    const { inputRange, y } = trajectory(p);
    const i = inputRange.indexOf(0.6);
    const free = p.lift + (p.dy - p.lift) * ((0.6 - 0.3) / 0.7) ** 2;
    expect(y[i]).toBeGreaterThan(free);
  });

  it('vueltas en 3D: las tiras se ven de canto y del revés; las estrellas destellan', () => {
    const pieces = confetti('done', screen, null, seeded(12));
    const strip = pieces.find((p) => p.shape === 'strip')!;
    const turn = flutter(strip)!;
    expect(turn.scale).toContain(-1);
    expect(turn.scale).toContain(0.15);
    expect(turn.inputRange.at(-1)).toBe(1);
    expect(turn.inputRange.length).toBeLessThanOrEqual(6 * 4 + 1);
    const dot = pieces.find((p) => p.shape === 'dot')!;
    expect(flutter(dot)).toBeNull();
    const star = confetti('trophy', screen, null, seeded(3)).find((p) => p.shape === 'star')!;
    const twinkle = flutter(star)!;
    expect(Math.min(...twinkle.scale)).toBeGreaterThan(0);
  });

  it('desde el ✓ de la izquierda, el abanico se inclina hacia el centro', () => {
    const pieces = confetti('done', screen, { x: 30, y: 400 }, seeded(8));
    const right = pieces.filter((p) => p.dx > 0).length;
    expect(right).toBeGreaterThan(pieces.length * 0.6);
  });
});
