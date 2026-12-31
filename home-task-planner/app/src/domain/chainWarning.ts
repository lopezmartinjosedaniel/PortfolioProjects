/**
 * Aviso de tareas encadenadas (0.80, lienzo de UX 19): «Tender la ropa» va después de «Poner la
 * lavadora». Si la anterior no se ha hecho, la siguiente espera (`waiting` en la vista).
 */
type ChainView = {
  id: string;
  title: string;
  afterTaskId: string | null;
  waiting: boolean;
  doneTodayId: string | null;
  status: string;
};

/** La anterior que falta, si `task` espera a otra y aún no se ha hecho hoy (EN1, EN2). */
export function waitsFor<T extends ChainView>(task: ChainView, views: T[]): T | null {
  if (!task.afterTaskId || !task.waiting || task.doneTodayId) return null;
  return views.find((v) => v.id === task.afterTaskId) ?? null;
}

/**
 * Las que esperan a `task`, si `task` está vencida o toca hoy y no se ha hecho (EN4): para la
 * etiqueta «Bloquea «…»».
 */
export function blocks<T extends ChainView>(task: ChainView, views: T[]): T[] {
  if (task.doneTodayId || (task.status !== 'overdue' && task.status !== 'today')) return [];
  return views.filter((v) => v.afterTaskId === task.id && v.id !== task.id && v.waiting);
}

/** `order` (0.105): orden lógico, no bloquea («Después de «Aspirar el salón»»). */
export type ChainTag = { kind: 'wait' | 'block' | 'after' | 'order'; text: string };

/**
 * La etiqueta de la fila: «Espera a «X»», «Bloquea «Y»» (o «Bloquea 2 tareas») o, si la
 * anterior ya está hecha, «Después de «X»» (0.80.3): toda encadenada lo dice.
 */
export function chainTag(task: ChainView, views: ChainView[]): ChainTag | null {
  const previous = waitsFor(task, views);
  if (previous) return { kind: 'wait', text: `Espera a «${previous.title}»` };
  const next = blocks(task, views);
  if (next.length === 1) return { kind: 'block', text: `Bloquea «${next[0].title}»` };
  if (next.length > 1) return { kind: 'block', text: `Bloquea ${next.length} tareas` };
  if (task.afterTaskId && !task.doneTodayId) {
    const before = views.find((v) => v.id === task.afterTaskId);
    if (before) return { kind: 'after', text: `Después de «${before.title}»` };
  }
  return null;
}

/** Texto de «Pedírselo al grupo…» (EN3). */
export function askGroupText(previous: string, next: string): string {
  return `¿Alguien puede hacer «${previous}»? «${next}» va después. — desde Hogarín`;
}

/**
 * Sin la vista calculada (p. ej. al tocar «Hecha» en un aviso): la encadenada espera si la
 * anterior no se ha hecho desde la última vez que se hizo ella (como `chainedDue`).
 */
export function isChainWaiting(previousLastDone: string | null, lastDone: string | null): boolean {
  return !(previousLastDone && (!lastDone || lastDone < previousLastDone));
}
