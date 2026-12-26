/**
 * Confeti (0.41; estilo de Hogarín desde la 0.75, lienzo 13.2): las piezas de cada celebración,
 * calculadas sin dibujar nada para poder probarlas. La capa `Confetti` las anima con un solo
 * valor por pieza.
 *
 * Las piezas se dibujan como la mascota: planas, redondeadas y con un contorno oscuro de su
 * mismo color. Hay tiras, puntos, ✓ y estrellas; las tiras dan vueltas en 3D (se ven de canto)
 * y frenan con el aire al caer.
 *
 * - `done`: una tarea hecha. Anillo y estallido corto desde donde la marcaste.
 * - `allDone`: lo último de hoy. Dos cañones desde las esquinas de abajo y, después, lluvia.
 * - `routine`: has acabado una rutina. Lluvia desde arriba.
 * - `trophy`: un logro. Lluvia dorada bajo el aviso, cuando ya ha bajado.
 * - `streak`: la racha sube. Chispas alrededor de la llama.
 */
export type BurstKind = 'done' | 'allDone' | 'routine' | 'trophy' | 'streak';

export type Point = { x: number; y: number };
export type Size = { width: number; height: number };

export type Shape = 'strip' | 'dot' | 'check' | 'star';

export type Piece = {
  /** Punto de salida. */
  x: number;
  y: number;
  /** Desplazamiento total al acabar. */
  dx: number;
  dy: number;
  /** Altura extra del arco (negativo: sube antes de caer). 0 en la lluvia. */
  lift: number;
  /** Vaivén lateral al caer, en px (0: cae recta). */
  sway: number;
  /** Vueltas, en grados. */
  rotate: number;
  width: number;
  height: number;
  shape: Shape;
  /** Índice en la paleta de la capa (`confettiPalette`). */
  color: number;
  /** Lo que tarda una vuelta en 3D (tiras y ✓) o un destello (estrellas); 0: nada. */
  flip: number;
  delay: number;
  duration: number;
};

export type ConfettiColor = { fill: string; deep: string };

/**
 * Colores del confeti, con su contorno (los mismos en tema claro y oscuro). El último hueco,
 * `ACCENT`, es el color elegido de Hogarín: se añade al pintar con `confettiPalette`.
 */
export const CONFETTI_COLORS: ConfettiColor[] = [
  { fill: '#3BAE7C', deep: '#1E5E42' },
  { fill: '#24845A', deep: '#1E5E42' },
  { fill: '#F2B632', deep: '#9C6F0A' },
  { fill: '#F27E6B', deep: '#9B3B2D' },
  { fill: '#5AA9E6', deep: '#1F5A8E' },
  { fill: '#8A5CC2', deep: '#43286E' },
  { fill: '#FFFFFF', deep: '#1E5E42' },
  { fill: '#FFD966', deep: '#9C6F0A' },
  { fill: '#FF7A45', deep: '#9B3B2D' },
  { fill: '#FFB347', deep: '#9B3B2D' },
];
export const ACCENT = CONFETTI_COLORS.length;

/** La paleta de la capa: la fija y, al final, el color de Hogarín. */
export function confettiPalette(accent: { body: string; deep: string }): ConfettiColor[] {
  return [...CONFETTI_COLORS, { fill: accent.body, deep: accent.deep }];
}

/** De qué colores es cada celebración. */
const PARTY = [0, 1, 2, 3, 4, 5, 6];
const GOLD = [2, 2, 7, 3, 6];
const EMBER = [8, 2, 9];
/** Parte de las piezas de fiesta que lleva el color de Hogarín. */
const ACCENT_SHARE = 0.3;

/** Cuántas piezas lleva cada celebración. */
export const PIECES: Record<BurstKind, number> = {
  done: 24,
  allDone: 84,
  routine: 50,
  trophy: 30,
  streak: 20,
};

/** Lo que tarda como mucho en acabar (para quitar la capa). */
export const MAX_MS: Record<BurstKind, number> = {
  done: 1300,
  allDone: 3400,
  routine: 3000,
  trophy: 1900,
  streak: 1400,
};

/** Retraso del logro: primero baja el aviso y luego cae lo dorado. */
export const TROPHY_DELAY_MS = 380;

const between = (rand: () => number, a: number, b: number) => a + (b - a) * rand();

type Look = Pick<Piece, 'shape' | 'color' | 'width' | 'height' | 'flip' | 'sway' | 'rotate'>;

function look(kind: BurstKind, rand: () => number): Look {
  const r = rand();
  const shape: Shape =
    kind === 'streak'
      ? 'dot'
      : kind === 'trophy'
        ? r < 0.35
          ? 'star'
          : r < 0.6
            ? 'dot'
            : 'strip'
        : r < 0.45
          ? 'strip'
          : r < 0.7
            ? 'dot'
            : r < 0.88
              ? 'check'
              : 'star';
  const color =
    kind === 'trophy'
      ? GOLD[Math.floor(rand() * GOLD.length)]
      : kind === 'streak'
        ? EMBER[Math.floor(rand() * EMBER.length)]
        : rand() < ACCENT_SHARE
          ? ACCENT
          : PARTY[Math.floor(rand() * PARTY.length)];
  const big = shape === 'check' || shape === 'star';
  const width =
    shape === 'dot' ? between(rand, 9, 12) : big ? between(rand, 14, 18) : between(rand, 7, 9);
  const height = shape === 'strip' ? between(rand, 13, 18) : width;
  return {
    shape,
    color,
    width,
    height,
    flip: shape === 'dot' ? 0 : between(rand, 260, 620),
    sway:
      shape === 'strip' || shape === 'check' ? between(rand, 4, 10) * (rand() < 0.5 ? -1 : 1) : 0,
    rotate: between(rand, 180, 620) * (rand() < 0.5 ? -1 : 1),
  };
}

/** Las piezas de una celebración. `rand` se puede fijar en las pruebas. */
export function confetti(
  kind: BurstKind,
  screen: Size,
  origin: Point | null,
  rand: () => number = Math.random,
): Piece[] {
  const pieces: Piece[] = [];
  const W = screen.width;
  const H = screen.height;
  const push = (p: Omit<Piece, keyof Look>) => pieces.push({ ...look(kind, rand), ...p });

  if (kind === 'routine') {
    for (let i = 0; i < PIECES.routine; i++) {
      const duration = between(rand, 1800, 2600);
      push({
        x: between(rand, 0, W),
        y: -20,
        dx: between(rand, -50, 50),
        dy: H + 40,
        lift: 0,
        delay: between(rand, 0, MAX_MS.routine - duration - 100),
        duration,
      });
    }
    return pieces;
  }

  if (kind === 'allDone') {
    // Dos cañones desde las esquinas de abajo, hacia arriba y hacia dentro…
    for (const side of [0, 1]) {
      for (let i = 0; i < 30; i++) {
        const angle = ((-90 + (side ? -1 : 1) * between(rand, 12, 38)) * Math.PI) / 180;
        const reach = between(rand, 0.55, 0.8) * H;
        push({
          x: side ? W + 6 : -6,
          y: H - 20,
          dx: Math.cos(angle) * reach * 0.9,
          lift: Math.sin(angle) * reach,
          dy: -between(rand, 0.05, 0.35) * H,
          delay: between(rand, 0, 160),
          duration: between(rand, 2100, 2700),
        });
      }
    }
    // …y luego cae algo de lluvia desde arriba.
    for (let i = 0; i < PIECES.allDone - 60; i++) {
      push({
        x: between(rand, 0, W),
        y: -16,
        dx: between(rand, -40, 40),
        dy: H + 30,
        lift: 0,
        delay: between(rand, 500, 1100),
        duration: between(rand, 2100, 2200),
      });
    }
    return pieces;
  }

  if (kind === 'trophy') {
    for (let i = 0; i < PIECES.trophy; i++) {
      const angle = between(rand, 0, Math.PI * 2);
      const reach = between(rand, 80, 170);
      push({
        x: W / 2 + between(rand, -0.35, 0.35) * W,
        y: 140,
        dx: Math.cos(angle) * reach * 0.8,
        lift: -between(rand, 20, 70),
        dy: between(rand, 200, 380),
        delay: TROPHY_DELAY_MS + between(rand, 0, 80),
        duration: between(rand, 1100, 1400),
      });
    }
    return pieces;
  }

  const from = origin ?? { x: W / 2, y: kind === 'streak' ? 140 : H / 3 };
  if (kind === 'streak') {
    for (let i = 0; i < PIECES.streak; i++) {
      const angle = between(rand, 0, Math.PI * 2);
      const reach = between(rand, 30, 80);
      push({
        x: from.x,
        y: from.y,
        dx: Math.cos(angle) * reach * 1.3,
        lift: Math.min(0, Math.sin(angle) * reach) - between(rand, 15, 35),
        dy: between(rand, 70, 150),
        delay: between(rand, 80, 200),
        duration: between(rand, 800, 1100),
      });
    }
    return pieces;
  }

  // done: en abanico hacia arriba (±65° alrededor de la vertical, inclinado hacia el centro si
  // sale de un lado, como el ✓ de la derecha).
  const lean = Math.max(-1, Math.min(1, (W / 2 - from.x) / (W / 2))) * 30;
  for (let i = 0; i < PIECES.done; i++) {
    const angle = ((-90 + lean + between(rand, -65, 65)) * Math.PI) / 180;
    const reach = between(rand, 70, 160);
    push({
      x: from.x,
      y: from.y,
      // El estallido se abre más a los lados de lo que sube (y algo de deriva al caer).
      dx: Math.cos(angle) * reach * 1.7 + between(rand, -20, 20),
      lift: Math.sin(angle) * reach,
      dy: between(rand, 130, 230),
      delay: between(rand, 0, 70),
      duration: between(rand, 950, 1200),
    });
  }
  return pieces;
}

const STEPS = [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1];
const RAIN_STEPS = [0, 0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875, 1];

/**
 * Las curvas de una pieza para `Animated.interpolate`. En el estallido sale disparada: se abre
 * a los lados frenando y sube frenando hasta el 30 % del tiempo; luego cae, frenada por el aire,
 * con un vaivén que acaba en su sitio. En la lluvia cae a velocidad constante y se mece.
 */
export function trajectory(p: Piece): { inputRange: number[]; x: number[]; y: number[] } {
  if (p.lift === 0) {
    return {
      inputRange: RAIN_STEPS,
      x: RAIN_STEPS.map((t) => p.dx * t + p.sway * Math.sin(2 * Math.PI * 2 * t)),
      y: RAIN_STEPS.map((t) => p.dy * t),
    };
  }
  const swayAt = (t: number) =>
    t <= 0.3 ? 0 : p.sway * Math.sin((2 * Math.PI * 2 * (t - 0.3)) / 0.7);
  return {
    inputRange: STEPS,
    x: STEPS.map((t) => p.dx * (1 - (1 - t) ** 3) + swayAt(t)),
    y: STEPS.map((t) =>
      t <= 0.3
        ? p.lift * (1 - (1 - t / 0.3) ** 2)
        : p.lift + (p.dy - p.lift) * ((t - 0.3) / 0.7) ** 1.6,
    ),
  };
}

/** Como mucho, cuántas vueltas en 3D se dibujan (más no se notan y alargan la curva). */
const MAX_FLIPS = 6;

/**
 * Las vueltas en 3D: escala vertical que pasa por 0 (de canto) y por −1 (del revés) en las tiras
 * y los ✓; un destello (crece y encoge) en las estrellas. null si la pieza no gira así.
 */
export function flutter(p: Piece): { inputRange: number[]; scale: number[] } | null {
  if (p.flip <= 0) return null;
  const cycles = Math.max(1, Math.min(MAX_FLIPS, Math.round(p.duration / p.flip)));
  const wave = p.shape === 'star' ? [1, 0.6, 1.15, 0.6] : [1, 0.15, -1, -0.15];
  const inputRange: number[] = [];
  const scale: number[] = [];
  for (let i = 0; i <= cycles * 4; i++) {
    inputRange.push(i / (cycles * 4));
    scale.push(wave[i % 4]);
  }
  return { inputRange, scale };
}

/** Cuánto vale el último toque para decidir desde dónde sale el estallido. */
export const TOUCH_TTL_MS = 1500;

/** Desde dónde sale el estallido de `done`: el último toque, si es reciente. */
export function burstOrigin(touch: (Point & { at: number }) | null, now: number): Point | null {
  if (!touch || now - touch.at > TOUCH_TTL_MS) return null;
  return { x: touch.x, y: touch.y };
}

/** La fiesta de «todo hecho» solo sale si acabas de marcar algo (no al abrir la app así). */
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
