/**
 * «Tengo X minutos» (0.63): con el tiempo que tienes, Hogarín arma una tanda con lo más
 * urgente que cabe (lo vencido, lo de hoy y lo que toca en los próximos días) y la recorre
 * con el temporizador, como una rutina.
 *
 * El temporizador guarda el recorrido en `routineId`; el de una tanda lleva el prefijo
 * `tanda:` y sus tareas en orden, para que «Hecha» en la notificación pase a la siguiente
 * aunque la app esté cerrada.
 */
import { addDays, type ISODate } from './dates';

export const TIME_RUN_PREFIX = 'tanda:';
export const BUDGET_OPTIONS = [10, 15, 30, 45] as const;
/** Lo que toca en estos días también puede entrar en la tanda (adelantarlo). */
export const BUDGET_LOOKAHEAD_DAYS = 3;

export function timeRunId(taskIds: string[]): string {
  return `${TIME_RUN_PREFIX}${taskIds.join(',')}`;
}

/** Tareas de una tanda, o null si el recorrido no es una tanda. */
export function tasksOfTimeRun(runId: string | null | undefined): string[] | null {
  if (!runId?.startsWith(TIME_RUN_PREFIX)) return null;
  const rest = runId.slice(TIME_RUN_PREFIX.length);
  return rest ? rest.split(',') : [];
}

export type BudgetCandidate = {
  id: string;
  status: 'overdue' | 'today' | 'upcoming';
  due: ISODate;
  urgency: number;
  estMinutes: number;
  doneTodayId: string | null;
  waiting?: boolean;
  title: string;
};

/** Candidatas en orden: vencidas, de hoy y próximas; dentro, más urgentes y antes primero. */
export function budgetCandidates<T extends BudgetCandidate>(views: T[], today: ISODate): T[] {
  const limit = addDays(today, BUDGET_LOOKAHEAD_DAYS);
  const rank = (t: T) => (t.status === 'overdue' ? 0 : t.status === 'today' ? 1 : 2);
  return views
    .filter((v) => !v.doneTodayId && !v.waiting && v.estMinutes > 0 && v.due <= limit)
    .sort(
      (a, b) =>
        rank(a) - rank(b) ||
        a.due.localeCompare(b.due) ||
        b.urgency - a.urgency ||
        a.title.localeCompare(b.title),
    );
}

export type BudgetRow<T> = { task: T; state: 'in' | 'out' | 'removed' };

/**
 * Llena la tanda en orden con lo que cabe en `minutes`; las sacadas a mano (`removed`) no
 * entran y su hueco lo ocupa la siguiente que quepa.
 */
export function pickBatch<T extends BudgetCandidate>(
  candidates: T[],
  minutes: number,
  removed: ReadonlySet<string>,
): { rows: BudgetRow<T>[]; chosen: T[]; used: number } {
  let used = 0;
  const chosen: T[] = [];
  const rows = candidates.map((task): BudgetRow<T> => {
    if (removed.has(task.id)) return { task, state: 'removed' };
    if (used + task.estMinutes <= minutes) {
      used += task.estMinutes;
      chosen.push(task);
      return { task, state: 'in' };
    }
    return { task, state: 'out' };
  });
  return { rows, chosen, used };
}
