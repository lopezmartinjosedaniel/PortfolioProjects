/**
 * Tareas encadenadas: «Recoger el tendedero» toca N días después de hacer
 * «Lavadora de color». Una tarea solo puede ir detrás de otra que no dependa de ella.
 */
type ChainLink = { id: string; afterTaskId: string | null };

/** Ids de las tareas que van detrás de `taskId`, directa o indirectamente. */
export function chainDescendants(tasks: ChainLink[], taskId: string): Set<string> {
  const out = new Set<string>();
  const queue = [taskId];
  while (queue.length > 0) {
    const current = queue.shift()!;
    for (const t of tasks) {
      if (t.afterTaskId === current && !out.has(t.id) && t.id !== taskId) {
        out.add(t.id);
        queue.push(t.id);
      }
    }
  }
  return out;
}

/** ¿Puede `taskId` (null si es nueva) ir detrás de `previousId` sin crear un ciclo? */
export function canChain(tasks: ChainLink[], taskId: string | null, previousId: string): boolean {
  if (taskId === null) return tasks.some((t) => t.id === previousId);
  if (taskId === previousId) return false;
  return tasks.some((t) => t.id === previousId) && !chainDescendants(tasks, taskId).has(previousId);
}

/** Días de espera: entre 0 (el mismo día) y 60. */
export function validAfterDays(days: number): boolean {
  return Number.isInteger(days) && days >= 0 && days <= 60;
}

/** Las tareas que van justo detrás de `taskId`. */
export function chainedAfter<T extends ChainLink>(tasks: T[], taskId: string): T[] {
  return tasks.filter((t) => t.afterTaskId === taskId && t.id !== taskId);
}

/**
 * Tareas que pueden ir delante de `taskId` (null si es nueva): ni ella, ni las que ya van
 * detrás de ella, ni las puntuales (desaparecen al hacerlas).
 */
export function chainOptionsFor<T extends ChainLink & { oneOff: boolean }>(
  tasks: T[],
  taskId: string | null,
): T[] {
  const behind = taskId ? chainDescendants(tasks, taskId) : new Set<string>();
  return tasks.filter((t) => !t.oneOff && t.id !== taskId && !behind.has(t.id));
}
