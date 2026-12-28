/**
 * Quién lleva días sin conectar (0.89, lienzo de UX 26, QA3): el servidor apunta el día (no la
 * hora) en que cada persona sincronizó por última vez. Desde 3 días, Hogar lo dice y Hoy avisa si
 * esa persona tiene algo tuyo sin ver. Quien oculta su día tampoco ve el de los demás (QA3.5).
 */
import { dateNames } from './dateNames';
import { diffDays, parseISODate, type ISODate } from './dates';

/** Días sin conectar desde los que se avisa (QA3.2). */
export const STALE_DAYS = 3;
/** Persona y día en que se cerró el aviso de Hoy («id:día»). */
export const PRESENCE_DISMISSED_KEY = 'hoy.conexion.cerrada';

export type PresenceMember = {
  id: string;
  userId: string | null;
  seenOn: string | null;
  seenHidden: boolean;
};

const ISO = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Días que lleva sin conectar, o null si no se avisa: soy yo, no tiene móvil, lo oculta (o lo
 * oculto yo), no se sabe todavía o son menos de 3 días.
 */
export function staleDays(
  m: PresenceMember,
  meId: string | null,
  myHidden: boolean,
  today: ISODate,
): number | null {
  if (m.id === meId || myHidden || m.seenHidden || !m.userId) return null;
  if (!m.seenOn || !ISO.test(m.seenOn)) return null;
  const days = diffDays(m.seenOn, today);
  return days >= STALE_DAYS ? days : null;
}

/** «Sin conectar desde el martes» o «… desde hace 12 días». */
export function staleLabel(seenOn: ISODate, today: ISODate): string {
  const days = diffDays(seenOn, today);
  if (days < 7)
    return `Sin conectar desde el ${dateNames().weekdays[parseISODate(seenOn).getDay()]}`;
  return `Sin conectar desde hace ${days} días`;
}

/** Mensaje para «Avisarle» si no hay avisos al momento (QA3.4). */
export const NUDGE_MESSAGE = 'Abre Hogarín cuando puedas: hay cosas nuevas en casa.';
