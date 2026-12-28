import { dateNames } from './dateNames';
import { diffDays, parseISODate, type ISODate } from './dates';

/**
 * Modo calma (0.99, lienzo de UX 34, QE2 A): ajuste opcional de este móvil, apagado de entrada.
 * Lo atrasado se pinta en ámbar en lugar de rojo, no se cuentan las vencidas ni las aplazadas y
 * los textos cambian «Vencida hace 4 días» por «Toca desde el jueves». Sin base de datos.
 */
export const CALM_KEY = 'apariencia.calma';

/** Título de la sección de vencidas en Hoy. */
export const CALM_OVERDUE_TITLE = 'De otros días';

/** «ayer», «el jueves» (hasta 6 días atrás) o «el 3 dic». */
export function pastDay(value: ISODate, today: ISODate): string {
  const diff = diffDays(value, today);
  if (diff <= 0) return 'hoy';
  if (diff === 1) return 'ayer';
  const d = parseISODate(value);
  const names = dateNames();
  if (diff < 7) return `el ${names.weekdays[d.getDay()]}`;
  return `el ${d.getDate()} ${names.monthsShort[d.getMonth()]}`;
}

/** Lo que dice una tarea atrasada: «Vencida hace 4 días» o, en calma, «Toca desde el jueves». */
export function overdueText(overdueDays: number, calm: boolean, today?: ISODate, due?: ISODate) {
  if (calm) {
    if (today && due) return `Toca desde ${pastDay(due, today)}`;
    return overdueDays === 1 ? 'Toca desde ayer' : `Toca desde hace ${overdueDays} días`;
  }
  return overdueDays === 1 ? 'Vencida ayer' : `Vencida hace ${overdueDays} días`;
}
