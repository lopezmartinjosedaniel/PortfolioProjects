/**
 * Silenciar una tarea (0.95, QD3): sus avisos dejan de llegar a este móvil. Sigue en Hoy, en el
 * reparto y en los avisos de los demás. Se guarda en local_settings como lista JSON de ids.
 */
export const MUTED_TASKS_KEY = 'avisos.silenciadas';
const MAX = 500;

export function parseMuted(value: string | null): string[] {
  if (!value) return [];
  try {
    const list = JSON.parse(value) as unknown;
    return Array.isArray(list) ? list.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

/** Nueva lista con la tarea silenciada o no; null si queda vacía (se borra el ajuste). */
export function toggleMuted(value: string | null, taskId: string, muted: boolean): string | null {
  const list = parseMuted(value).filter((id) => id !== taskId);
  if (muted) list.push(taskId);
  return list.length ? JSON.stringify(list.slice(-MAX)) : null;
}
