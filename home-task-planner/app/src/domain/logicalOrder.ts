import type { ChainTag } from './chainWarning';
import { fold } from './quickAdd';

/**
 * Orden lógico de las tareas (0.105, lienzo de UX 49.1, DL1–DL5 A): lo que, por su naturaleza,
 * se hace antes que otra cosa el mismo día. De arriba abajo y de seco a mojado: recoger, quitar
 * el polvo, aspirar o barrer y, al final, fregar el suelo. No bloquea nada (a diferencia de las
 * encadenadas): ordena Hoy, dice «Después de «…»» y, en un empate de carga, junta las dos en la
 * misma persona. Cada orden incluido se puede quitar y se pueden añadir órdenes propios; los dos
 * se guardan para todo el hogar (`household_settings.task_order`). Sin base de datos.
 */

export type OrderTask = {
  id: string;
  title: string;
  roomId: string | null;
  wholeHouse: boolean;
  /** Encadenada a otra (esa relación ya la cubre la cadena). */
  afterTaskId?: string | null;
};

/** Lo que reconoce una tarea por su título (sin tildes ni mayúsculas). */
type Matcher = { test(title: string): boolean };

export type OrderRule = {
  id: string;
  before: Matcher;
  after: Matcher;
  /** Por qué, en una frase corta. */
  reason: string;
  /** Vale aunque estén en habitaciones distintas (la ropa: se lava en un sitio y se plancha en otro). */
  anyRoom?: boolean;
};

const TIDY = /\b(recoger|ordenar)\b/;
const NOT_TIDY = /\b(ropa|tendedero|basura|compra|lavavajillas|juguetes del jardin)\b/;
const DUST = /\bpolvo\b/;
const DRY_FLOOR = /\b(aspirar|aspiradora|barrer)\b/;
const WET_FLOOR = /\b(fregar (el |los )?suelos?|fregona|mopa)\b/;
const BED = /\b(hacer (la|las) camas?|sabanas)\b/;
const DISHES = /\b(platos|vajilla|lavavajillas)\b/;
const COUNTER = /\bencimeras?\b/;
const BATH_TOP = /\b(espejos?|lavabo|inodoro|vater|limpiar el bano|bano completo)\b/;

const tidy: Matcher = { test: (t) => TIDY.test(t) && !NOT_TIDY.test(t) };

/** Los órdenes incluidos, en el orden en que se explican. */
export const ORDER_RULES: OrderRule[] = [
  { id: 'tidy-dust', before: tidy, after: DUST, reason: 'Despejar antes de limpiar.' },
  { id: 'tidy-dry', before: tidy, after: DRY_FLOOR, reason: 'Despejar antes de limpiar.' },
  { id: 'tidy-wet', before: tidy, after: WET_FLOOR, reason: 'Despejar antes de limpiar.' },
  {
    id: 'dust-dry',
    before: DUST,
    after: DRY_FLOOR,
    reason: 'De arriba abajo: el polvo cae al suelo.',
  },
  {
    id: 'dust-wet',
    before: DUST,
    after: WET_FLOOR,
    reason: 'De arriba abajo: el polvo cae al suelo.',
  },
  {
    id: 'dry-wet',
    before: DRY_FLOOR,
    after: WET_FLOOR,
    reason: 'De seco a mojado: el polvo mojado se pega.',
  },
  { id: 'bed-dry', before: BED, after: DRY_FLOOR, reason: 'Las sábanas sueltan polvo y pelusa.' },
  {
    id: 'dishes-counter',
    before: DISHES,
    after: COUNTER,
    reason: 'Lo que salpica cae en la encimera.',
  },
  { id: 'dishes-wet', before: DISHES, after: WET_FLOOR, reason: 'Lo que gotea cae al suelo.' },
  { id: 'counter-wet', before: COUNTER, after: WET_FLOOR, reason: 'Lo que gotea cae al suelo.' },
  { id: 'bath-wet', before: BATH_TOP, after: WET_FLOOR, reason: 'De arriba abajo.' },
  {
    id: 'wash-hang',
    before: /\b(poner (una )?lavadora|lavadora)\b/,
    after: /\btender\b/,
    reason: 'Primero se lava, luego se tiende.',
    anyRoom: true,
  },
  {
    id: 'hang-iron',
    before: /\btender\b/,
    after: /\bplanchar\b/,
    reason: 'Se plancha lo que ya está seco.',
    anyRoom: true,
  },
];

/** Lo guardado para el hogar: órdenes incluidos quitados y órdenes propios. */
export type TaskOrderSettings = {
  /** Claves `antes>después` de los órdenes incluidos que se han quitado. */
  off: string[];
  /** Órdenes propios: `before` va antes que `after`. */
  own: { before: string; after: string }[];
};

export const EMPTY_ORDER: TaskOrderSettings = { off: [], own: [] };
/**
 * Máximo de entradas de cada lista: con ids de 36 caracteres el texto queda por debajo de los
 * 4000 que admite el servidor en un campo. Al pasarse se olvidan las más antiguas.
 */
export const MAX_ORDER_ENTRIES = 20;

export const pairKey = (before: string, after: string) => `${before}>${after}`;

const isId = (v: unknown): v is string => typeof v === 'string' && v.length > 0 && v.length <= 64;

export function parseTaskOrder(value: string | null | undefined): TaskOrderSettings {
  if (!value) return EMPTY_ORDER;
  try {
    const raw = JSON.parse(value) as { off?: unknown; own?: unknown };
    const off = Array.isArray(raw.off)
      ? raw.off.filter(
          (k): k is string => typeof k === 'string' && /^[^>]{1,64}>[^>]{1,64}$/.test(k),
        )
      : [];
    const own = Array.isArray(raw.own)
      ? raw.own.filter(
          (o): o is { before: string; after: string } =>
            !!o &&
            typeof o === 'object' &&
            isId((o as { before?: unknown }).before) &&
            isId((o as { after?: unknown }).after) &&
            (o as { before: string }).before !== (o as { after: string }).after,
        )
      : [];
    return { off: off.slice(0, MAX_ORDER_ENTRIES), own: own.slice(0, MAX_ORDER_ENTRIES) };
  } catch {
    return EMPTY_ORDER;
  }
}

export function taskOrderValue(s: TaskOrderSettings): string | null {
  if (s.off.length === 0 && s.own.length === 0) return null;
  return JSON.stringify({
    off: s.off.slice(-MAX_ORDER_ENTRIES),
    own: s.own.slice(-MAX_ORDER_ENTRIES).map((o) => ({ before: o.before, after: o.after })),
  });
}

export type OrderPair = {
  before: string;
  after: string;
  /** Regla incluida, o null si es un orden propio. */
  ruleId: string | null;
  reason: string;
  /** Si está quitado (solo los incluidos; para enseñarlo apagado en la ficha). */
  off: boolean;
};

const sameArea = (a: OrderTask, b: OrderTask) =>
  a.wholeHouse || b.wholeHouse || (a.roomId !== null && a.roomId === b.roomId);

const chained = (a: OrderTask, b: OrderTask) => a.afterTaskId === b.id || b.afterTaskId === a.id;

/**
 * Todos los órdenes entre las tareas: los incluidos que encajan por título y habitación (también
 * los quitados, marcados con `off`) y los propios. Nunca dos veces el mismo par, ni uno que ya
 * cubre una cadena, ni los dos sentidos de un mismo par (manda el propio).
 */
export function orderPairs(tasks: OrderTask[], settings: TaskOrderSettings): OrderPair[] {
  const byId = new Map(tasks.map((t) => [t.id, t]));
  const off = new Set(settings.off);
  const out = new Map<string, OrderPair>();
  for (const o of settings.own) {
    const a = byId.get(o.before);
    const b = byId.get(o.after);
    if (!a || !b || a.id === b.id) continue;
    out.set(pairKey(a.id, b.id), {
      before: a.id,
      after: b.id,
      ruleId: null,
      reason: 'Orden propio del hogar.',
      off: false,
    });
  }
  const folded = tasks.map((t) => ({ t, f: fold(t.title) }));
  for (const rule of ORDER_RULES) {
    for (const x of folded) {
      if (!rule.before.test(x.f) || rule.after.test(x.f)) continue;
      for (const y of folded) {
        if (x.t.id === y.t.id || !rule.after.test(y.f) || rule.before.test(y.f)) continue;
        if (!rule.anyRoom && !sameArea(x.t, y.t)) continue;
        if (chained(x.t, y.t)) continue;
        const key = pairKey(x.t.id, y.t.id);
        if (out.has(key) || out.has(pairKey(y.t.id, x.t.id))) continue;
        out.set(key, {
          before: x.t.id,
          after: y.t.id,
          ruleId: rule.id,
          reason: rule.reason,
          off: off.has(key),
        });
      }
    }
  }
  return [...out.values()];
}

/** Los órdenes que cuentan (sin los quitados). */
export function activePairs(tasks: OrderTask[], settings: TaskOrderSettings): OrderPair[] {
  return orderPairs(tasks, settings).filter((p) => !p.off);
}

/** Tareas que van justo antes o después de cada una (para el reparto). */
export function orderNeighbours(pairs: OrderPair[]): Map<string, Set<string>> {
  const out = new Map<string, Set<string>>();
  const add = (a: string, b: string) => {
    const s = out.get(a) ?? new Set<string>();
    s.add(b);
    out.set(a, s);
  };
  for (const p of pairs) {
    add(p.before, p.after);
    add(p.after, p.before);
  }
  return out;
}

/**
 * Ordena una lista de Hoy (DL1 A): si una tarea sale antes que otra que debería ir antes que
 * ella, la mueve justo detrás. Solo entre las que están en la lista; con ciclos (órdenes propios
 * contradictorios) deja el orden de partida en lo que no puede resolver.
 */
export function orderLogically<T extends { id: string }>(items: T[], pairs: OrderPair[]): T[] {
  if (pairs.length === 0 || items.length < 2) return items;
  const present = new Set(items.map((t) => t.id));
  const before = new Map<string, string[]>();
  for (const p of pairs) {
    if (!present.has(p.before) || !present.has(p.after)) continue;
    before.set(p.after, [...(before.get(p.after) ?? []), p.before]);
  }
  if (before.size === 0) return items;
  const out: T[] = [];
  const placed = new Set<string>();
  const visiting = new Set<string>();
  const byId = new Map(items.map((t) => [t.id, t]));
  const place = (t: T) => {
    if (placed.has(t.id) || visiting.has(t.id)) return;
    visiting.add(t.id);
    for (const id of before.get(t.id) ?? []) place(byId.get(id)!);
    visiting.delete(t.id);
    placed.add(t.id);
    out.push(t);
  };
  // Cada tarea, en su sitio; las que van antes, justo delante si aún no han salido.
  for (const t of items) place(t);
  return out;
}

/**
 * La tarea pendiente que debería hacerse antes que `taskId` (la primera de la lista), para la
 * línea «Después de «…»».
 */
export function pendingBefore<T extends { id: string; title: string; doneTodayId: string | null }>(
  taskId: string,
  items: T[],
  pairs: OrderPair[],
): T | null {
  for (const p of pairs) {
    if (p.after !== taskId) continue;
    const t = items.find((x) => x.id === p.before);
    if (t && !t.doneTodayId) return t;
  }
  return null;
}

/** La etiqueta de la fila en Hoy: «Después de «Aspirar el salón»», si esa sigue pendiente. */
export function orderTag<T extends { id: string; title: string; doneTodayId: string | null }>(
  taskId: string,
  items: T[],
  pairs: OrderPair[],
): ChainTag | null {
  const self = items.find((x) => x.id === taskId);
  if (!self || self.doneTodayId) return null;
  const before = pendingBefore(taskId, items, pairs);
  return before ? { kind: 'order', text: `Después de «${before.title}»` } : null;
}
