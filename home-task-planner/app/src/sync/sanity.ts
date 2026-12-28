/**
 * Seguridad 0.90.3: las fechas que llegan de fuera (servidor o copia de seguridad) se comprueban
 * antes de guardarlas. Una ausencia con el fin «zzzz» (el servidor solo pedía fin ≥ inicio, como
 * texto) dejaba la app colgada en todos los móviles del hogar. Mismo formato que exige el servidor.
 */
const DAY = /^2[01][0-9]{2}-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$/;

/** Columnas con un día (AAAA-MM-DD) de cada tabla sincronizada. */
export const DATE_COLUMNS: Record<string, string[]> = {
  absences: ['start_date', 'end_date'],
  appliances: ['bought_on', 'warranty_until'],
  extra_work: ['done_on'],
  completions: ['done_on', 'prev_pinned_date', 'prev_postponed_until'],
  expenses: ['spent_on'],
  household_settings: ['auto_rebalanced_on'],
  members: ['seen_on'],
  plan_overrides: ['on_date'],
  task_skips: ['day'],
  tasks: ['start_date', 'pinned_date', 'postponed_until', 'auto_on'],
};

export const isDay = (v: unknown): boolean => typeof v === 'string' && DAY.test(v);

/** La fila no trae ningún día mal formado (null vale: las obligatorias las exige la base de datos). */
export function hasSaneDates(table: string, row: Record<string, unknown>): boolean {
  return (DATE_COLUMNS[table] ?? []).every((c) => row[c] == null || isDay(row[c]));
}
