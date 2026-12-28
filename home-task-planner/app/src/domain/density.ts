import { formatRelativeDay, type ISODate } from './dates';

/**
 * Tamaño de las filas de tareas (0.77, lienzo de UX 15): «cómoda» es la de siempre (hasta tres
 * líneas, con barra de urgencia y «…»), «compacta» dos líneas y «mínima» una.
 */
export type Density = 'comoda' | 'compacta' | 'minima';

export const DENSITY_KEY = 'tareas.densidad';

export const DENSITY_OPTIONS: { value: Density; label: string }[] = [
  { value: 'comoda', label: 'Cómoda' },
  { value: 'compacta', label: 'Compacta' },
  { value: 'minima', label: 'Mínima' },
];

/** Lo guardado, o compacta si no hay nada (lo recomendado, DE1). */
export function parseDensity(value: string | null | undefined): Density {
  return value === 'comoda' || value === 'minima' ? value : 'compacta';
}

/** «Mañana», «El jueves», «5 ene»: el día de una aplazada, corto y con mayúscula. */
export function shortDay(value: ISODate, today: ISODate): string {
  const text = formatRelativeDay(value, today).replace(/^el (\d)/, '$1');
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export type DayGroup<T> = { day: ISODate; label: string; items: T[] };

/**
 * Las aplazadas agrupadas por el día al que vuelven (DE3), en orden: «Mañana · 3», «5 ene · 1»…
 * Así la fila no repite la fecha.
 */
export function groupByDay<T extends { postponedUntil: ISODate | null }>(
  tasks: T[],
  today: ISODate,
): DayGroup<T>[] {
  const groups = new Map<ISODate, T[]>();
  for (const t of tasks) {
    const day = t.postponedUntil ?? today;
    groups.set(day, [...(groups.get(day) ?? []), t]);
  }
  return [...groups.entries()]
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([day, items]) => ({ day, label: shortDay(day, today), items }));
}
