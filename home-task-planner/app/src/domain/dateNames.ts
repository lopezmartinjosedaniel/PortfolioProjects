import type { ISODate } from './dates';

/**
 * Nombres de días y meses (0.80, lienzo de UX 18, CB2): un solo sitio para toda la app, primer
 * paso del plan de traducciones (docs/i18n/plan-traducciones.md).
 *
 * El español usa estas tablas, comprobadas una a una: así no cambia ningún texto que ya se ve y no
 * depende de cómo formatee fechas cada móvil. Los demás idiomas salen de Intl (los datos de
 * idioma del sistema); si el móvil no los tiene, se usa el español.
 */
export const APP_LOCALE = 'es';

export type DateNames = {
  /** Domingo primero, como `Date.getDay()`. */
  weekdays: string[];
  weekdaysShort: string[];
  months: string[];
  monthsShort: string[];
};

const ES: DateNames = {
  weekdays: ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'],
  weekdaysShort: ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'],
  months: [
    'enero',
    'febrero',
    'marzo',
    'abril',
    'mayo',
    'junio',
    'julio',
    'agosto',
    'septiembre',
    'octubre',
    'noviembre',
    'diciembre',
  ],
  monthsShort: [
    'ene',
    'feb',
    'mar',
    'abr',
    'may',
    'jun',
    'jul',
    'ago',
    'sept',
    'oct',
    'nov',
    'dic',
  ],
};

const cache = new Map<string, DateNames>();

const isSpanish = (locale: string) => locale.toLowerCase().split(/[-_]/)[0] === 'es';

/** Nombres de días y meses en `locale`; en español (o si no hay datos), las tablas de arriba. */
export function dateNames(locale: string = APP_LOCALE): DateNames {
  if (isSpanish(locale)) return ES;
  const hit = cache.get(locale);
  if (hit) return hit;
  let names = ES;
  try {
    const lang = locale.toLowerCase().split(/[-_]/)[0];
    const resolved = new Intl.DateTimeFormat(locale).resolvedOptions().locale.toLowerCase();
    if (resolved.split(/[-_]/)[0] === lang) {
      const fmt = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(locale, o);
      const wl = fmt({ weekday: 'long' });
      const ws = fmt({ weekday: 'short' });
      const ml = fmt({ month: 'long' });
      const ms = fmt({ month: 'short' });
      // 4 ene 2026 fue domingo.
      const day = (i: number) => new Date(2026, 0, 4 + i, 12);
      const month = (i: number) => new Date(2026, i, 15, 12);
      names = {
        weekdays: [0, 1, 2, 3, 4, 5, 6].map((i) => wl.format(day(i))),
        weekdaysShort: [0, 1, 2, 3, 4, 5, 6].map((i) => ws.format(day(i))),
        months: [...Array(12).keys()].map((i) => ml.format(month(i))),
        monthsShort: [...Array(12).keys()].map((i) => ms.format(month(i))),
      };
    }
  } catch {
    names = ES;
  }
  cache.set(locale, names);
  return names;
}

const cap = (s: string) => (s ? s[0].toLocaleUpperCase() + s.slice(1) : s);

export type HeaderDates = { long: string; short: string; min: string };

/**
 * Las tres longitudes de la fecha de la cabecera de Hoy (CB1): «Sábado, 26 de diciembre»,
 * «Sáb, 26 dic» y «Sáb 26». En otros idiomas, el orden y la puntuación de Intl.
 */
export function headerDates(date: Date, locale: string = APP_LOCALE): HeaderDates {
  const n = dateNames(locale);
  const d = date.getDate();
  if (isSpanish(locale) || n === ES) {
    const wd = date.getDay();
    const m = date.getMonth();
    return {
      long: `${cap(ES.weekdays[wd])}, ${d} de ${ES.months[m]}`,
      short: `${cap(ES.weekdaysShort[wd])}, ${d} ${ES.monthsShort[m]}`,
      min: `${cap(ES.weekdaysShort[wd])} ${d}`,
    };
  }
  const f = (o: Intl.DateTimeFormatOptions) => cap(new Intl.DateTimeFormat(locale, o).format(date));
  return {
    long: f({ weekday: 'long', day: 'numeric', month: 'long' }),
    short: f({ weekday: 'short', day: 'numeric', month: 'short' }),
    min: f({ weekday: 'short', day: 'numeric' }),
  };
}

/**
 * La más larga que cabe en una línea, sin reducir la letra (CB1). `fits` dice si un texto cabe
 * (se mide en pantalla); si ninguno cabe, la mínima.
 */
export function pickHeaderDate(dates: HeaderDates, fits: (text: string) => boolean): string {
  return [dates.long, dates.short, dates.min].find(fits) ?? dates.min;
}

/** Ayuda para fechas ISO. */
export const headerDatesOf = (value: ISODate, locale?: string) => {
  const [y, m, d] = value.split('-').map(Number);
  return headerDates(new Date(y, m - 1, d, 12), locale);
};
