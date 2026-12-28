/**
 * «Ponerse al día» (0.89, lienzo de UX 26, QA1): cuando se juntan muchas vencidas de otros días,
 * cada una vuelve a su próxima vez desde hoy, sin contar como hecha ni como fallo y sin cambiar el
 * reparto. Por dentro es «quitar de hoy» con el motivo «Otra» y esta nota fija: así los móviles con
 * una versión anterior lo sincronizan sin problemas, y Estadísticas no lo cuenta.
 */
import { addDays, type ISODate } from './dates';

/** Vencidas de otros días desde las que Hoy ofrece ponerse al día. */
export const CATCH_UP_MIN = 8;
/** Nota de los registros de «Ponerse al día» (no sale en Estadísticas). */
export const CATCH_UP_NOTE = 'Ponerse al día';
/** Día en que se pulsó «Ahora no» en la tarjeta de Hoy. */
export const CATCH_UP_DISMISSED_KEY = 'hoy.aldia.cerrada';
/** Días que la tarjeta no vuelve a salir tras «Ahora no». */
export const CATCH_UP_SNOOZE_DAYS = 7;

export type CatchUpTask = {
  id: string;
  due: ISODate;
  oneOff: boolean;
  waiting: boolean;
  mode: 'rotating' | 'fixed' | 'joint';
  assignedMemberId: string | null;
};

/**
 * Lo que se puede poner al día: vencidas de días anteriores, mías o sin asignar (QA1.3). No las
 * de una vez (no tienen siguiente vez), ni las conjuntas (son también de otras personas).
 */
export function catchUpCandidates<T extends CatchUpTask>(
  overdue: T[],
  today: ISODate,
  meId: string | null,
): T[] {
  return overdue.filter(
    (t) =>
      t.due < today &&
      !t.oneOff &&
      !t.waiting &&
      t.mode !== 'joint' &&
      (t.assignedMemberId === null || meId === null || t.assignedMemberId === meId),
  );
}

/** Si la tarjeta de Hoy debe salir (QA1.1): bastantes vencidas y sin «Ahora no» reciente. */
export function showCatchUpCard(count: number, dismissedOn: string | null, today: ISODate) {
  if (count < CATCH_UP_MIN) return false;
  if (!dismissedOn || !/^\d{4}-\d{2}-\d{2}$/.test(dismissedOn)) return true;
  return addDays(dismissedOn as ISODate, CATCH_UP_SNOOZE_DAYS) <= today;
}

export const isCatchUpNote = (note: string | null | undefined) => note === CATCH_UP_NOTE;
