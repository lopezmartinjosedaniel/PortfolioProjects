/** Gestos en las filas de tareas (0.31, HU14.6). */

export type SwipeAction = 'done' | 'postpone';

/** Lo que hay que arrastrar para que cuente: un tercio de la fila, entre 80 y 140 dp. */
export function swipeThreshold(width: number): number {
  return Math.min(140, Math.max(80, width / 3));
}

/** Un arrastre es de la fila (y no del scroll) si va claramente de lado. */
export function isHorizontalSwipe(dx: number, dy: number): boolean {
  return Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy) * 2;
}

/**
 * Qué hace un arrastre al soltar: a la derecha, hecha (o deshacer); a la izquierda, aplazar.
 * Si esa dirección no está disponible, nada.
 */
export function swipeAction(
  dx: number,
  width: number,
  can: { done: boolean; postpone: boolean },
): SwipeAction | null {
  const t = swipeThreshold(width);
  if (dx >= t && can.done) return 'done';
  if (dx <= -t && can.postpone) return 'postpone';
  return null;
}

/** Cuánto se mueve la fila: libre hacia donde hay acción, con resistencia hacia donde no. */
export function swipeOffset(dx: number, can: { done: boolean; postpone: boolean }): number {
  if ((dx > 0 && !can.done) || (dx < 0 && !can.postpone)) return dx / 6;
  return dx;
}
