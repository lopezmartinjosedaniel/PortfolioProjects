import { db } from '@/db/client';
import { setLocal } from '@/db/personalRepo';

/** Ajuste de este móvil: 'off' si no se quiere el aviso del resumen del domingo. */
export const WEEKLY_NOTICE_KEY = 'weekly.notice';

export function setWeeklyNotice(on: boolean) {
  setLocal(db, WEEKLY_NOTICE_KEY, on ? null : 'off');
}
