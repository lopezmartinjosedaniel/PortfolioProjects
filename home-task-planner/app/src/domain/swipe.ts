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

// ── Hojas inferiores (0.36.2) ───────────────────────────────────────────

/** Un arrastre es de la hoja si va claramente hacia abajo. */
export function isSheetDrag(dx: number, dy: number): boolean {
  return dy > 8 && dy > Math.abs(dx) * 1.5;
}

/** Franja de arriba de la hoja (asa y título) desde la que el arrastre siempre la mueve. */
export const SHEET_TOP_ZONE = 72;
/** Franja del asa: tocarla ya empieza el arrastre (no hay nada que pulsar en ella). */
export const SHEET_HANDLE_ZONE = 32;

/** Si un toque que empieza en `y` (pantalla) cae en la franja `zone` de una hoja con el borde en `top`. */
export function inSheetZone(y: number, top: number | null, zone: number): boolean {
  if (top === null) return false;
  const d = y - top;
  return d >= 0 && d <= zone;
}

/** Cuánto baja la hoja al arrastrar: libre hacia abajo, con resistencia hacia arriba. */
export function sheetOffset(dy: number): number {
  return dy >= 0 ? dy : dy / 6;
}

/**
 * Si al soltar se cierra: bajada de más de un tercio de su altura (al menos 80 dp)
 * o un gesto rápido hacia abajo.
 */
export function sheetDismiss(dy: number, vy: number, height: number): boolean {
  return dy > Math.max(80, height / 3) || (vy > 0.8 && dy > 20);
}
