/**
 * Confeti (0.41): las piezas de cada celebración, calculadas sin dibujar nada para poder
 * probarlas. La capa `Confetti` las anima con un solo valor por pieza.
 *
 * - `done`: una tarea hecha. Estallido pequeño desde donde la marcaste.
 * - `allDone`: lo último de hoy. Lluvia desde arriba por toda la pantalla.
 * - `routine`: has acabado una rutina. Lluvia, algo menor.
 * - `trophy`: un logro. Estallido dorado bajo el aviso de arriba.
 */
export type BurstKind = 'done' | 'allDone' | 'routine' | 'trophy';

export type Point = { x: number; y: number };
export type Size = { width: number; height: number };

export type Piece = {
  /** Punto de salida. */
  x: number;
  y: number;
  /** Desplazamiento total al acabar. */
  dx: number;
  dy: number;
  /** Altura extra del arco (negativo: sube antes de caer). 0 en la lluvia. */
  lift: number;
  /** Vueltas, en grados. */
  rotate: number;
  width: number;
  height: number;
  round: boolean;
  /** Índice en la paleta de la capa. */
  color: number;
  delay: number;
  duration: number;
};

/** Colores del confeti (los mismos en tema claro y oscuro). */
export const CONFETTI_COLORS = ['#2E7D5B', '#5BBE8F', '#F2C14E', '#F28C6B', '#6FA8DC', '#B48EDB'];
const GOLD = [2, 2, 3, 1];

/** Cuántas piezas lleva cada celebración. */
export const PIECES: Record<BurstKind, number> = { done: 26, allDone: 70, routine: 50, trophy: 28 };

/** Lo que tarda como mucho en acabar (para quitar la capa). */
export const MAX_MS: Record<BurstKind, number> = {
  done: 1100,
  allDone: 3400,
  routine: 3000,
  trophy: 1500,
};

const between = (rand: () => number, a: number, b: number) => a + (b - a) * rand();

/** Las piezas de una celebración. `rand` se puede fijar en las pruebas. */
export function confetti(
  kind: BurstKind,
  screen: Size,
  origin: Point | null,
  rand: () => number = Math.random,
): Piece[] {
  const n = PIECES[kind];
  const pieces: Piece[] = [];
  const rain = kind === 'allDone' || kind === 'routine';
  for (let i = 0; i < n; i++) {
    const round = rand() < 0.3;
    const w = round ? between(rand, 6, 9) : between(rand, 5, 8);
    const h = round ? w : between(rand, 9, 14);
    const color =
      kind === 'trophy'
        ? GOLD[Math.floor(rand() * GOLD.length)]
        : Math.floor(rand() * CONFETTI_COLORS.length);
    if (rain) {
      const duration = between(rand, kind === 'allDone' ? 2000 : 1800, 2600);
      const delay = between(rand, 0, MAX_MS[kind] - duration - 100);
      pieces.push({
        x: between(rand, 0, screen.width),
        y: -20,
        dx: between(rand, -50, 50),
        dy: screen.height + 40,
        lift: 0,
        rotate: between(rand, 270, 900) * (rand() < 0.5 ? -1 : 1),
        width: w,
        height: h,
        round,
        color,
        delay,
        duration,
      });
    } else {
      const from = origin ?? {
        x: screen.width / 2,
        y: kind === 'trophy' ? 140 : screen.height / 3,
      };
      // En abanico hacia arriba (±70° alrededor de la vertical, inclinado hacia el centro si sale
      // de un lado, como el ✓ de la izquierda); en todas direcciones en el logro.
      const lean = Math.max(-1, Math.min(1, (screen.width / 2 - from.x) / (screen.width / 2))) * 35;
      const angle =
        kind === 'trophy'
          ? between(rand, 0, Math.PI * 2)
          : ((-90 + lean + between(rand, -70, 70)) * Math.PI) / 180;
      const reach = kind === 'trophy' ? between(rand, 90, 190) : between(rand, 80, 170);
      const fall = kind === 'trophy' ? between(rand, 140, 240) : between(rand, 120, 220);
      pieces.push({
        x: from.x,
        y: from.y,
        // El estallido se abre más a los lados de lo que sube (y algo de deriva al caer).
        dx: Math.cos(angle) * reach * (kind === 'trophy' ? 1 : 1.8) + between(rand, -25, 25),
        dy: Math.sin(angle) * reach * 0.4 + fall,
        lift: Math.sin(angle) * reach,
        rotate: between(rand, 180, 540) * (rand() < 0.5 ? -1 : 1),
        width: w,
        height: h,
        round,
        color,
        delay: between(rand, 0, 80),
        duration: between(rand, MAX_MS[kind] - 400, MAX_MS[kind] - 100),
      });
    }
  }
  return pieces;
}

/**
 * Las curvas de una pieza para `Animated.interpolate`. En el estallido sale disparada: se abre
 * a los lados frenando y sube frenando hasta el 30 % del tiempo; luego cae acelerando. En la
 * lluvia cae y deriva a velocidad constante.
 */
export function trajectory(p: Piece): { inputRange: number[]; x: number[]; y: number[] } {
  if (p.lift === 0) return { inputRange: [0, 1], x: [0, p.dx], y: [0, p.dy] };
  const steps = [0, 0.1, 0.2, 0.3, 0.45, 0.6, 0.8, 1];
  return {
    inputRange: steps,
    x: steps.map((t) => p.dx * (1 - (1 - t) ** 3)),
    y: steps.map((t) =>
      t <= 0.3
        ? p.lift * (1 - (1 - t / 0.3) ** 2)
        : p.lift + (p.dy - p.lift) * ((t - 0.3) / 0.7) ** 2,
    ),
  };
}

/** Cuánto vale el último toque para decidir desde dónde sale el estallido. */
export const TOUCH_TTL_MS = 1500;

/** Desde dónde sale el estallido de `done`: el último toque, si es reciente. */
export function burstOrigin(touch: (Point & { at: number }) | null, now: number): Point | null {
  if (!touch || now - touch.at > TOUCH_TTL_MS) return null;
  return { x: touch.x, y: touch.y };
}

/** La lluvia de «todo hecho» solo sale si acabas de marcar algo (no al abrir la app así). */
export const ALL_DONE_WINDOW_MS = 4000;
export function justFinished(lastDoneAt: number | null, now: number): boolean {
  return lastDoneAt !== null && now - lastDoneAt <= ALL_DONE_WINDOW_MS;
}

/** Generador repetible para las pruebas. */
export function seeded(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5;
    s >>>= 0;
    return s / 0x100000000;
  };
}
