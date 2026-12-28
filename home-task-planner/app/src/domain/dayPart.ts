/**
 * Momento del día de una tarea (0.46): mañana, tarde o noche. Sirve para agrupar y ordenar
 * Hoy («Momento del día») y se elige en el formulario de la tarea. null = cuando sea.
 */
export type DayPart = 'morning' | 'afternoon' | 'night';

export const DAY_PARTS: { value: DayPart; label: string; icon: string; hint: string }[] = [
  { value: 'morning', label: 'Mañana', icon: 'sunny-outline', hint: 'Hasta las 14:00' },
  { value: 'afternoon', label: 'Tarde', icon: 'partly-sunny-outline', hint: 'De 14:00 a 20:00' },
  { value: 'night', label: 'Noche', icon: 'moon-outline', hint: 'Desde las 20:00' },
];

export const DAY_PART_LABEL: Record<DayPart, string> = {
  morning: 'Mañana',
  afternoon: 'Tarde',
  night: 'Noche',
};

/** «por la mañana», para la línea de la tarea. */
export const DAY_PART_PHRASE: Record<DayPart, string> = {
  morning: 'por la mañana',
  afternoon: 'por la tarde',
  night: 'por la noche',
};

export function isDayPart(value: unknown): value is DayPart {
  return value === 'morning' || value === 'afternoon' || value === 'night';
}

/** Momento de una hora (minutos desde medianoche): mañana hasta las 14, tarde hasta las 20. */
export function dayPartAt(minutes: number): DayPart {
  if (minutes < 14 * 60) return 'morning';
  if (minutes < 20 * 60) return 'afternoon';
  return 'night';
}

/**
 * Momento en que se hace hoy: el elegido en la tarea o, si no tiene y está planificada a una
 * hora hoy, el de esa hora. null = cuando sea.
 */
export function effectiveDayPart(t: {
  dayPart: string | null;
  pinnedDate: string | null;
  pinnedMinutes: number | null;
  due: string;
}): DayPart | null {
  if (isDayPart(t.dayPart)) return t.dayPart;
  if (t.pinnedDate !== null && t.pinnedDate === t.due && t.pinnedMinutes !== null) {
    return dayPartAt(t.pinnedMinutes);
  }
  return null;
}

/** Orden para listas: mañana, tarde, noche y, al final, lo que no tiene momento. */
export function dayPartRank(part: DayPart | null): number {
  return part === null ? 3 : DAY_PARTS.findIndex((p) => p.value === part);
}
