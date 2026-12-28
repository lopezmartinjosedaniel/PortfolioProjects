import { addDays, type ISODate } from './dates';

/**
 * Disfraces de Hogarín según el calendario de fiestas (0.47). Opcional: Ajustes › «Disfraces
 * en fiestas» (activado por defecto mientras Hogarín se muestre).
 */
export type Costume = 'christmas' | 'newYear' | 'kings' | 'carnival' | 'valentine' | 'halloween';

/** Ajuste de este móvil: «off» quita los disfraces. */
export const FESTIVE_KEY = 'ui.mascotFestive';

export const COSTUMES: { value: Costume; label: string; when: string }[] = [
  { value: 'christmas', label: 'Gorro de Navidad', when: 'del 15 de diciembre al 5 de enero' },
  { value: 'newYear', label: 'Gorro de fiesta', when: 'Nochevieja y Año Nuevo' },
  { value: 'kings', label: 'Corona de Reyes', when: '6 de enero' },
  { value: 'carnival', label: 'Antifaz de Carnaval', when: 'del sábado al martes de Carnaval' },
  { value: 'valentine', label: 'Corazones', when: '14 de febrero' },
  { value: 'halloween', label: 'Sombrero de bruja', when: 'del 25 de octubre al 1 de noviembre' },
];

/** Domingo de Pascua (cálculo gregoriano anónimo, de Meeus/Jones/Butcher). */
export function easterSunday(year: number): ISODate {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/** El disfraz de ese día, o null si no hay fiesta. */
export function festiveCostume(date: ISODate): Costume | null {
  const md = date.slice(5);
  const year = Number(date.slice(0, 4));
  if (md === '01-06') return 'kings';
  if (md === '12-31' || md === '01-01') return 'newYear';
  if (md >= '12-15' || md <= '01-05') return 'christmas';
  if (md === '02-14') return 'valentine';
  if (md >= '10-25' && md <= '11-01') return 'halloween';
  // Carnaval: del sábado al martes antes del Miércoles de Ceniza (Pascua − 46).
  const easter = easterSunday(year);
  if (date >= addDays(easter, -50) && date <= addDays(easter, -47)) return 'carnival';
  return null;
}

/** Texto del ajuste: qué lleva hoy o qué disfraces hay. */
export function festiveHelp(today: ISODate): string {
  const now = festiveCostume(today);
  const label = COSTUMES.find((c) => c.value === now)?.label;
  const all =
    'gorro de Navidad, corona de Reyes, antifaz de Carnaval, corazones en San Valentín y sombrero de bruja en Halloween';
  return label
    ? `Hoy lleva: ${label.charAt(0).toLowerCase() + label.slice(1)}. Se pone ${all}.`
    : `Hogarín se viste para las fiestas: ${all}.`;
}
