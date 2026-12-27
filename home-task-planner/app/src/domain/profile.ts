import type { ISODate } from './dates';
import type { DayPart } from './dayPart';
import { maskIncludes, type DayMinutes, type DaysMask } from './time';

/** Rutina diaria de una persona (formulario inicial, espec. HU2.1). */
export type DailyRoutine = {
  wakeMinutes: DayMinutes | null;
  sleepMinutes: DayMinutes | null;
  /** Días fuera de casa (trabajo o estudio) y su horario. */
  awayMask: DaysMask;
  awayFrom: DayMinutes | null;
  awayTo: DayMinutes | null;
  /** Días de teletrabajo: aunque sean de trabajo, se está en casa. */
  teleworkMask: DaysMask;
};

type Window = { from: DayMinutes; to: DayMinutes };

/** Franjas del día en que no conviene avisar: durmiendo o fuera de casa. */
export function quietWindows(r: DailyRoutine, day: ISODate): Window[] {
  const out: Window[] = [];
  if (r.wakeMinutes !== null && r.sleepMinutes !== null) {
    if (r.sleepMinutes > r.wakeMinutes) {
      out.push({ from: 0, to: r.wakeMinutes }, { from: r.sleepMinutes, to: 24 * 60 });
    } else {
      // Se acuesta después de medianoche: duerme entre las dos horas.
      out.push({ from: r.sleepMinutes, to: r.wakeMinutes });
    }
  }
  const away =
    maskIncludes(r.awayMask, day) &&
    !maskIncludes(r.teleworkMask, day) &&
    r.awayFrom !== null &&
    r.awayTo !== null &&
    r.awayTo > r.awayFrom;
  if (away) out.push({ from: r.awayFrom!, to: r.awayTo! });
  return out;
}

/**
 * Hora de un aviso respetando las franjas de sueño y fuera de casa (espec. M9):
 * si cae dentro, se pasa al final de la franja; si eso ya es hora de dormir,
 * ese día no avisa (null).
 */
export function quietAdjust(
  minutes: DayMinutes,
  r: DailyRoutine | null,
  day: ISODate,
): DayMinutes | null {
  if (!r) return minutes;
  const windows = quietWindows(r, day);
  let t = minutes;
  for (let i = 0; i < windows.length + 1; i++) {
    const w = windows.find((x) => t >= x.from && t < x.to);
    if (!w) return t;
    t = w.to;
    if (t >= 24 * 60) return null;
  }
  return null;
}

/**
 * Hora de aviso sugerida (espec. HU2.2): al volver a casa los días de trabajo fuera,
 * o una hora después de levantarse.
 */
export function suggestReminderTime(r: DailyRoutine): DayMinutes {
  if (r.awayMask !== 0 && r.awayTo !== null) return Math.min(r.awayTo + 30, 23 * 60);
  if (r.wakeMinutes !== null) return Math.min(r.wakeMinutes + 60, 23 * 60);
  return 9 * 60;
}

export type Preferences = Record<string, 'like' | 'avoid'>;

export function parsePreferences(json: string | null | undefined): Preferences {
  try {
    const value: unknown = JSON.parse(json ?? '{}');
    if (!value || typeof value !== 'object') return {};
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>).filter(
        ([, v]) => v === 'like' || v === 'avoid',
      ),
    ) as Preferences;
  } catch {
    return {};
  }
}

/** Horas de cada momento del día (minutos desde medianoche), como en `dayPartAt`. */
const PART_RANGE: Record<DayPart, [number, number]> = {
  morning: [7 * 60, 14 * 60],
  afternoon: [14 * 60, 20 * 60],
  night: [20 * 60, 24 * 60],
};

/**
 * Si esa persona está fuera de casa ese día y, en una tarea de mañana, tarde o noche, durante
 * más de la mitad de ese momento (0.86, lienzo de UX 24, RV3). Sin horario guardado, fuera todo
 * el día. El teletrabajo cuenta como en casa.
 */
export function awayDuring(
  r: Pick<DailyRoutine, 'awayMask' | 'awayFrom' | 'awayTo' | 'teleworkMask'> & {
    wakeMinutes?: DayMinutes | null;
    sleepMinutes?: DayMinutes | null;
  },
  day: ISODate,
  part: DayPart | null,
): boolean {
  if (!maskIncludes(r.awayMask, day) || maskIncludes(r.teleworkMask, day)) return false;
  if (!part || r.awayFrom === null || r.awayTo === null || r.awayTo <= r.awayFrom) return true;
  let [start, end] = PART_RANGE[part];
  if (part === 'morning' && r.wakeMinutes != null && r.wakeMinutes < end) start = r.wakeMinutes;
  if (part === 'night' && r.sleepMinutes != null && r.sleepMinutes > start) end = r.sleepMinutes;
  const overlap = Math.min(end, r.awayTo) - Math.max(start, r.awayFrom);
  return overlap * 2 > end - start;
}
