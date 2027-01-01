/**
 * Primer día de cada tarea al crear el hogar (0.108, revisión visual, tablero 54, RV1 A).
 *
 * Antes, todas las tareas nuevas tocaban el día del alta: el plan prometía ~75 min al día y Hoy
 * pedía más de 4 horas el primer día. Ahora las diarias tocan hoy y cada una de las demás cae
 * dentro de su primer ciclo (las semanales en la primera semana, las mensuales en las primeras 4
 * semanas), en el día que deja los días más equilibrados en minutos.
 */

/** Ventana máxima: nada se va más allá de las primeras 4 semanas. */
export const FIRST_DAYS_WINDOW = 28;

export type FirstDayTask = { id: string; frequencyDays: number; minutes: number };

/** Días que se suman a hoy para el primer día de cada tarea (0 = hoy). */
export function firstDayOffsets(list: readonly FirstDayTask[]): Map<string, number> {
  const load = new Array<number>(FIRST_DAYS_WINDOW).fill(0);
  const out = new Map<string, number>();
  // Primero las de ciclo corto (tienen menos sitio) y, a igual ciclo, las más largas.
  const ordered = [...list].sort(
    (a, b) => a.frequencyDays - b.frequencyDays || b.minutes - a.minutes || (a.id < b.id ? -1 : 1),
  );
  for (const t of ordered) {
    const freq = Math.max(1, Math.round(t.frequencyDays));
    const window = Math.min(freq, FIRST_DAYS_WINDOW);
    let best = 0;
    let bestCost = Infinity;
    for (let offset = 0; offset < window; offset++) {
      let cost = 0;
      for (let d = offset; d < FIRST_DAYS_WINDOW; d += freq) cost += load[d];
      if (cost < bestCost) {
        best = offset;
        bestCost = cost;
      }
    }
    for (let d = best; d < FIRST_DAYS_WINDOW; d += freq) load[d] += Math.max(0, t.minutes);
    out.set(t.id, best);
  }
  return out;
}
