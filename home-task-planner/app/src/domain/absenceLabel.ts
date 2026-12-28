import type { Absence } from './absences';
import { formatLongDate, type ISODate } from './dates';
import { formatTime } from './time';

const range = (a: ISODate, b: ISODate) =>
  a === b ? formatLongDate(a) : `${formatLongDate(a)} – ${formatLongDate(b)}`;

/** Fechas y, si tiene, horas (0.96): «martes 12 de enero, de 9:00 a 14:00». */
export function absenceLabel(a: Absence): string {
  const s = a.startTime ?? null;
  const e = a.endTime ?? null;
  if (s === null && e === null) return range(a.startDate, a.endDate);
  if (a.startDate === a.endDate) {
    if (s !== null && e !== null)
      return `${formatLongDate(a.startDate)}, de ${formatTime(s)} a ${formatTime(e)}`;
    return s !== null
      ? `${formatLongDate(a.startDate)}, desde las ${formatTime(s)}`
      : `${formatLongDate(a.startDate)}, hasta las ${formatTime(e!)}`;
  }
  const from =
    s !== null
      ? `${formatLongDate(a.startDate)} (desde las ${formatTime(s)})`
      : formatLongDate(a.startDate);
  const to =
    e !== null
      ? `${formatLongDate(a.endDate)} (vuelve a las ${formatTime(e)})`
      : formatLongDate(a.endDate);
  return `${from} – ${to}`;
}
