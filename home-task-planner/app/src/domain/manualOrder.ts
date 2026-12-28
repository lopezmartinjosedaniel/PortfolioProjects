/**
 * «Mi orden» de Hoy (0.92, QB1): el orden que cada persona pone a mano, guardado en este móvil
 * como una lista de ids. Lo nuevo va al final, en el orden de urgencia de siempre.
 */
export const TODAY_ORDER_KEY = 'hoy.orden';
/** Ids recordados como mucho (de sobra para las tareas de un hogar). */
const MAX = 3000;

export function parseOrder(value: string | null): string[] {
  if (!value) return [];
  try {
    const list: unknown = JSON.parse(value);
    return Array.isArray(list) ? list.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function orderValue(ids: string[]): string | null {
  return ids.length ? JSON.stringify(ids.slice(0, MAX)) : null;
}

/** Ordena según `order`; lo que no está en él va detrás, en el orden en que llegó. */
export function applyOrder<T extends { id: string }>(items: T[], order: string[]): T[] {
  const pos = new Map(order.map((id, i) => [id, i]));
  return items
    .map((t, i) => ({ t, i }))
    .sort((a, b) => {
      const pa = pos.get(a.t.id);
      const pb = pos.get(b.t.id);
      if (pa !== undefined && pb !== undefined) return pa - pb;
      if (pa !== undefined) return -1;
      if (pb !== undefined) return 1;
      return a.i - b.i;
    })
    .map((x) => x.t);
}

/** Mueve el elemento de `from` a `to` (índices dentro de la lista). */
export function moveItem<T>(list: T[], from: number, to: number): T[] {
  if (from === to || from < 0 || from >= list.length) return list;
  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(Math.max(0, Math.min(to, next.length)), 0, item);
  return next;
}

/**
 * Guarda el orden de lo que se ve ahora sin perder el de las tareas que hoy no salen: las
 * visibles toman sus nuevas posiciones y las demás conservan su sitio relativo detrás.
 */
export function mergeOrder(saved: string[], visible: string[]): string[] {
  const shown = new Set(visible);
  return [...visible, ...saved.filter((id) => !shown.has(id))];
}

/** A qué posición va una fila arrastrada `dy` puntos, con filas de `rowHeight`. */
export function dropIndex(from: number, dy: number, rowHeight: number, count: number): number {
  const to = from + Math.round(dy / Math.max(1, rowHeight));
  return Math.max(0, Math.min(count - 1, to));
}
