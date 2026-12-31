import { addDays, type ISODate } from './dates';
import { INTL_DAY_IDS, INTL_DAYS, type IntlDayId } from './intlDays';

/**
 * Disfraces de Hogarín según las fiestas (0.47). Desde la 0.101 (lienzo 36, SB5):
 * - los festivos salen del calendario de festivos del móvil o, sin él, de una tabla con los
 *   festivos nacionales del país del móvil (SB5.1);
 * - las demás fiestas (36.3, sin las judías y con el Orgullo todo junio) solo si se activan a mano;
 * - un festivo sin disfraz propio lleva el gorro de fiesta (SB5.4);
 * - los disfraces son objetos festivos, nunca prendas ni símbolos sagrados (SB5.3).
 * Opcional: Ajustes › «Disfraces en fiestas» (activado por defecto mientras Hogarín se muestre).
 */
export type Costume =
  | 'christmas'
  | 'newYear'
  | 'kings'
  | 'carnival'
  | 'valentine'
  | 'halloween'
  | 'muertos'
  | 'anniversary'
  | 'women'
  | 'earth'
  | 'pride'
  | 'easter'
  | 'lantern'
  | 'lights'
  | 'diya'
  | 'holi'
  | 'lunarLantern'
  | 'nowruz'
  // Días internacionales (0.105, lienzo 44.7): un símbolo pequeño, sin ambiente.
  | IntlDayId;

/** Todos los disfraces, en el orden de los iconos de fiesta (plugin withFestiveIcons). */
export const ALL_COSTUMES: Costume[] = [
  'christmas',
  'newYear',
  'kings',
  'carnival',
  'valentine',
  'halloween',
  'muertos',
  'anniversary',
  'women',
  'earth',
  'pride',
  'easter',
  'lantern',
  'lights',
  'diya',
  'holi',
  'lunarLantern',
  'nowruz',
  ...INTL_DAY_IDS,
];

/** Ajuste de este móvil: «off» quita los disfraces. */
export const FESTIVE_KEY = 'ui.mascotFestive';
/** Fiestas activadas a mano (ids separados por comas). */
export const FESTIVALS_KEY = 'ui.festivals';
/** De dónde salen los festivos: «calendar» (calendario del móvil), «off» o null (país del móvil). */
export const HOLIDAY_SOURCE_KEY = 'ui.holidaySource';
/** Calendario de festivos elegido (id del calendario del móvil). */
export const HOLIDAY_CALENDAR_KEY = 'ui.holidayCalendar';
/** Festivos leídos del calendario del móvil (JSON de {@link HolidayCache}). */
export const HOLIDAYS_KEY = 'ui.holidays';
/** Icono de la app en fiestas (IC1–IC2): «1» encendido; desactivado por defecto. */
export const FESTIVE_ICON_KEY = 'ui.festiveIcon';

export type HolidaySource = 'calendar' | 'country' | 'off';

export function parseHolidaySource(raw: string | null | undefined): HolidaySource {
  return raw === 'calendar' || raw === 'off' ? raw : 'country';
}

export type Holiday = { date: ISODate; name: string };
export type HolidayCache = { calendarId: string; fetchedOn: ISODate; items: Holiday[] };

export function parseHolidayCache(raw: string | null | undefined): HolidayCache | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw) as HolidayCache;
    return Array.isArray(v?.items) ? v : null;
  } catch {
    return null;
  }
}

// ---------- Fechas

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

/**
 * Día gregoriano de una fecha del calendario hégira tabular (aritmético). Puede ir un día antes o
 * después de lo que diga la luna en cada país: por eso las fiestas islámicas tienen margen y el
 * calendario de festivos del móvil, si lo hay, manda.
 */
export function hijriToGregorian(year: number, month: number, day: number): ISODate {
  const jd =
    day +
    Math.ceil(29.5 * (month - 1)) +
    (year - 1) * 354 +
    Math.floor((3 + 11 * year) / 30) +
    1948439.5 -
    1;
  const z = Math.floor(jd + 0.5);
  const alpha = Math.floor((z - 1867216.25) / 36524.25);
  const a = z + 1 + alpha - Math.floor(alpha / 4);
  const b = a + 1524;
  const c = Math.floor((b - 122.1) / 365.25);
  const d = Math.floor(365.25 * c);
  const e = Math.floor((b - d) / 30.6001);
  const dd = b - d - Math.floor(30.6001 * e);
  const mm = e < 14 ? e - 1 : e - 13;
  const yy = mm > 2 ? c - 4716 : c - 4715;
  return `${yy}-${String(mm).padStart(2, '0')}-${String(dd).padStart(2, '0')}`;
}

/** ¿Cae `date` en algún tramo [desde, hasta] de un mes y día del año hégira, cerca de esa fecha? */
function inHijri(date: ISODate, month: number, fromDay: number, toDay: number): boolean {
  const g = Number(date.slice(0, 4));
  const approx = Math.round((g - 622) * (365.2425 / 354.367));
  for (let h = approx - 1; h <= approx + 1; h++) {
    if (date >= hijriToGregorian(h, month, fromDay) && date <= hijriToGregorian(h, month, toDay)) {
      return true;
    }
  }
  return false;
}

/**
 * Fiestas lunisolares (calendario hindú y chino): día principal de 2027 a 2036, de almanaques
 * publicados; las fuentes discrepan en uno o dos días en algunos años, de ahí el margen.
 */
const LUNISOLAR: Record<'diwali' | 'holi' | 'lunarNewYear', Record<number, string>> = {
  diwali: {
    2027: '10-29',
    2028: '10-17',
    2029: '11-05',
    2030: '10-26',
    2031: '11-14',
    2032: '11-02',
    2033: '10-22',
    2034: '11-10',
    2035: '10-30',
    2036: '10-19',
  },
  holi: {
    2027: '03-22',
    2028: '03-11',
    2029: '03-01',
    2030: '03-20',
    2031: '03-09',
    2032: '03-27',
    2033: '03-16',
    2034: '03-05',
    2035: '03-24',
    2036: '03-12',
  },
  lunarNewYear: {
    2027: '02-06',
    2028: '01-26',
    2029: '02-13',
    2030: '02-03',
    2031: '01-23',
    2032: '02-11',
    2033: '01-31',
    2034: '02-19',
    2035: '02-08',
    2036: '01-28',
  },
};

function nearLunisolar(
  date: ISODate,
  key: keyof typeof LUNISOLAR,
  before: number,
  after: number,
): boolean {
  const year = Number(date.slice(0, 4));
  for (const y of [year - 1, year, year + 1]) {
    const md = LUNISOLAR[key][y];
    if (!md) continue;
    const day = `${y}-${md}` as ISODate;
    if (date >= addDays(day, -before) && date <= addDays(day, after)) return true;
  }
  return false;
}

// ---------- Fiestas que se activan a mano (36.3)

export type FestivalGroup =
  | 'Civiles e internacionales'
  | 'Días internacionales'
  | 'Días de la ONU'
  | 'Cristianas'
  | 'Islámicas'
  | 'Hindúes'
  | 'Asia oriental y Persia';

export type FestivalId =
  | 'newYear'
  | 'valentine'
  | 'carnival'
  | 'halloween'
  | 'muertos'
  | 'anniversary'
  | 'women'
  | 'earth'
  | 'pride'
  | 'christmas'
  | 'kings'
  | 'orthodoxChristmas'
  | 'easter'
  | 'ramadan'
  | 'eidFitr'
  | 'eidAdha'
  | 'diwali'
  | 'holi'
  | 'lunarNewYear'
  | 'nowruz'
  | IntlDayId;

export type FestiveContext = {
  /** Mes y día en que se creó el hogar («MM-DD»), para el aniversario. */
  anniversary?: string | null;
};

type Festival = {
  id: FestivalId;
  group: FestivalGroup;
  label: string;
  when: string;
  costume: Costume;
  costumeLabel: string;
  active: (date: ISODate, ctx: FestiveContext) => boolean;
};

const md = (d: ISODate) => d.slice(5);
const easterRel = (date: ISODate, from: number, to: number) => {
  const e = easterSunday(Number(date.slice(0, 4)));
  return date >= addDays(e, from) && date <= addDays(e, to);
};

export const FESTIVALS: Festival[] = [
  {
    id: 'newYear',
    group: 'Civiles e internacionales',
    label: 'Año Nuevo',
    when: 'Nochevieja y Año Nuevo',
    costume: 'newYear',
    costumeLabel: 'gorro de fiesta',
    active: (d) => md(d) === '12-31' || md(d) === '01-01',
  },
  {
    id: 'valentine',
    group: 'Civiles e internacionales',
    label: 'San Valentín',
    when: '14 de febrero',
    costume: 'valentine',
    costumeLabel: 'corazones',
    active: (d) => md(d) === '02-14',
  },
  {
    id: 'carnival',
    group: 'Civiles e internacionales',
    label: 'Carnaval',
    when: 'del sábado al martes de Carnaval',
    costume: 'carnival',
    costumeLabel: 'antifaz',
    // Del sábado al martes antes del Miércoles de Ceniza (Pascua − 46).
    active: (d) => easterRel(d, -50, -47),
  },
  {
    id: 'halloween',
    group: 'Civiles e internacionales',
    label: 'Halloween',
    when: 'del 25 de octubre al 1 de noviembre',
    costume: 'halloween',
    costumeLabel: 'sombrero de bruja',
    active: (d) => md(d) >= '10-25' && md(d) <= '11-01',
  },
  {
    id: 'muertos',
    group: 'Civiles e internacionales',
    label: 'Día de Muertos',
    when: '1 y 2 de noviembre',
    costume: 'muertos',
    costumeLabel: 'corona de flores de cempasúchil',
    active: (d) => md(d) === '11-01' || md(d) === '11-02',
  },
  {
    id: 'anniversary',
    group: 'Civiles e internacionales',
    label: 'Aniversario del hogar',
    when: 'el día en que se creó el hogar',
    costume: 'anniversary',
    costumeLabel: 'tarta pequeña con vela',
    active: (d, ctx) => !!ctx.anniversary && md(d) === ctx.anniversary,
  },
  {
    id: 'women',
    group: 'Días internacionales',
    label: 'Día Internacional de las Mujeres',
    when: '8 de marzo',
    costume: 'women',
    costumeLabel: 'lazo violeta',
    active: (d) => md(d) === '03-08',
  },
  {
    id: 'earth',
    group: 'Días internacionales',
    label: 'Día de la Tierra',
    when: '22 de abril',
    costume: 'earth',
    costumeLabel: 'hojita en la chimenea',
    active: (d) => md(d) === '04-22',
  },
  {
    id: 'pride',
    group: 'Días internacionales',
    label: 'Orgullo',
    when: 'todo junio',
    costume: 'pride',
    costumeLabel: 'banderín arcoíris',
    active: (d) => md(d) >= '06-01' && md(d) <= '06-30',
  },
  // Días internacionales de la ONU y sus agencias (0.105, lienzo 44.7, ID1 A).
  ...INTL_DAYS.map((day): Festival => ({
    id: day.id,
    group: 'Días de la ONU',
    label: day.label,
    when: day.when,
    costume: day.id,
    costumeLabel: day.symbolLabel,
    active: (d) => md(d) === day.md,
  })),
  {
    id: 'christmas',
    group: 'Cristianas',
    label: 'Navidad',
    when: 'del 15 de diciembre al 5 de enero',
    costume: 'christmas',
    costumeLabel: 'gorro de Navidad',
    active: (d) => md(d) >= '12-15' || md(d) <= '01-05',
  },
  {
    id: 'kings',
    group: 'Cristianas',
    label: 'Reyes',
    when: '6 de enero',
    costume: 'kings',
    costumeLabel: 'corona',
    active: (d) => md(d) === '01-06',
  },
  {
    id: 'orthodoxChristmas',
    group: 'Cristianas',
    label: 'Navidad ortodoxa',
    when: '7 de enero',
    costume: 'christmas',
    costumeLabel: 'gorro de Navidad',
    active: (d) => md(d) === '01-07',
  },
  {
    id: 'easter',
    group: 'Cristianas',
    label: 'Pascua',
    when: 'del Viernes Santo al lunes de Pascua',
    costume: 'easter',
    costumeLabel: 'huevo pintado',
    active: (d) => easterRel(d, -2, 1),
  },
  {
    id: 'ramadan',
    group: 'Islámicas',
    label: 'Ramadán',
    when: 'el mes de Ramadán',
    costume: 'lantern',
    costumeLabel: 'farolillo',
    active: (d) => inHijri(d, 9, 1, 29),
  },
  {
    id: 'eidFitr',
    group: 'Islámicas',
    label: 'Eid al-Fitr',
    when: 'al acabar Ramadán (3 días)',
    costume: 'lantern',
    costumeLabel: 'farolillo',
    active: (d) => inHijri(d, 10, 1, 3),
  },
  {
    id: 'eidAdha',
    group: 'Islámicas',
    label: 'Eid al-Adha',
    when: '10 de Dhu al-Hiyya (4 días)',
    costume: 'lights',
    costumeLabel: 'guirnalda de luces',
    active: (d) => inHijri(d, 12, 10, 13),
  },
  {
    id: 'diwali',
    group: 'Hindúes',
    label: 'Diwali',
    when: '5 días en octubre o noviembre',
    costume: 'diya',
    costumeLabel: 'lamparita de aceite',
    active: (d) => nearLunisolar(d, 'diwali', 2, 2),
  },
  {
    id: 'holi',
    group: 'Hindúes',
    label: 'Holi',
    when: 'luna llena de marzo (2 días)',
    costume: 'holi',
    costumeLabel: 'manchas de colores',
    active: (d) => nearLunisolar(d, 'holi', 1, 1),
  },
  {
    id: 'lunarNewYear',
    group: 'Asia oriental y Persia',
    label: 'Año Nuevo lunar',
    when: 'entre el 21 de enero y el 20 de febrero',
    costume: 'lunarLantern',
    costumeLabel: 'farolillo rojo',
    active: (d) => nearLunisolar(d, 'lunarNewYear', 1, 2),
  },
  {
    id: 'nowruz',
    group: 'Asia oriental y Persia',
    label: 'Nowruz',
    when: '20 y 21 de marzo',
    costume: 'nowruz',
    costumeLabel: 'brotes verdes',
    active: (d) => md(d) === '03-20' || md(d) === '03-21',
  },
];

export const FESTIVAL_GROUPS: FestivalGroup[] = [
  'Civiles e internacionales',
  'Días internacionales',
  'Cristianas',
  'Islámicas',
  'Hindúes',
  'Asia oriental y Persia',
];

/** Orden en que se miran (lo más corto y concreto antes; el Orgullo, que dura un mes, al final). */
const PRIORITY: FestivalId[] = [
  'anniversary',
  'kings',
  'newYear',
  'orthodoxChristmas',
  'valentine',
  'women',
  'earth',
  'nowruz',
  'eidFitr',
  'eidAdha',
  'holi',
  'diwali',
  'lunarNewYear',
  'easter',
  'carnival',
  'muertos',
  'halloween',
  'christmas',
  'ramadan',
  // Un día internacional cede ante cualquier fiesta (ID4 A), pero va antes que el mes del Orgullo.
  ...INTL_DAY_IDS,
  'pride',
];

export function parseFestivals(raw: string | null | undefined): Set<FestivalId> {
  const ids = new Set(FESTIVALS.map((f) => f.id));
  return new Set(
    (raw ?? '')
      .split(',')
      .map((s) => s.trim())
      .filter((s): s is FestivalId => ids.has(s as FestivalId)),
  );
}

export function formatFestivals(set: Set<FestivalId>): string | null {
  const list = FESTIVALS.map((f) => f.id).filter((id) => set.has(id));
  return list.length ? list.join(',') : null;
}

// ---------- Festivos: nombres → disfraz y tabla por país

const strip = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

/** Palabras de los nombres de festivos (en los idiomas de los calendarios más comunes). */
const MATCHES: [RegExp, Costume][] = [
  [/(nuevo (chino|lunar)|lunar new year|chinese new year|spring festival|tet\b)/, 'lunarLantern'],
  [/(reyes|epifania|epiphany|dreikonig|befana)/, 'kings'],
  [/(nochevieja|ano nuevo|new year|nouvel an|neujahr|capodanno|ano novo|silvester)/, 'newYear'],
  [
    /(navidad|christmas|noel|weihnacht|natale|\bnatal\b|nochebuena|san esteban|boxing day)/,
    'christmas',
  ],
  [
    /(pascua|easter|paques|ostern|pasqua|pasquetta|santo|good friday|karfreitag|sexta-feira santa)/,
    'easter',
  ],
  [/(carnaval|carnival|karneval|rosenmontag|mardi gras)/, 'carnival'],
  [/halloween/, 'halloween'],
  [/valent/, 'valentine'],
  [/(muertos|day of the dead)/, 'muertos'],
  [/(dia internacional de la mujer|mujeres|women'?s day)/, 'women'],
  [/(dia de la tierra|earth day)/, 'earth'],
  [/(orgullo|pride)/, 'pride'],
  [/(eid al-adha|eid ul-adha|aid el-kebir|cordero|sacrificio|kurban)/, 'lights'],
  [/(ramad|eid al-fitr|eid ul-fitr|aid el-fitr|fin del ayuno)/, 'lantern'],
  [/(diwali|deepavali)/, 'diya'],
  [/\bholi\b/, 'holi'],
  [/(nowruz|norouz|nouruz)/, 'nowruz'],
];

/** Disfraz para un festivo del calendario: el de su fiesta o, si no tiene, el gorro de fiesta. */
export function holidayCostume(name: string): Costume {
  const n = strip(name);
  for (const [re, costume] of MATCHES) if (re.test(n)) return costume;
  return 'newYear';
}

type CountryHoliday = [string, string] | [number, string];
/** Festivos nacionales por país: «MM-DD» o días desde el Domingo de Pascua. */
const COUNTRY: Record<string, CountryHoliday[]> = {
  ES: [
    ['01-01', 'Año Nuevo'],
    ['01-06', 'Epifanía del Señor'],
    [-2, 'Viernes Santo'],
    ['05-01', 'Fiesta del Trabajo'],
    ['08-15', 'Asunción de la Virgen'],
    ['10-12', 'Fiesta Nacional de España'],
    ['11-01', 'Todos los Santos'],
    ['12-06', 'Día de la Constitución'],
    ['12-08', 'Inmaculada Concepción'],
    ['12-25', 'Navidad'],
  ],
  MX: [
    ['01-01', 'Año Nuevo'],
    ['05-01', 'Día del Trabajo'],
    ['09-16', 'Día de la Independencia'],
    ['12-25', 'Navidad'],
  ],
  AR: [
    ['01-01', 'Año Nuevo'],
    [-2, 'Viernes Santo'],
    ['05-01', 'Día del Trabajador'],
    ['05-25', 'Revolución de Mayo'],
    ['07-09', 'Día de la Independencia'],
    ['12-08', 'Inmaculada Concepción'],
    ['12-25', 'Navidad'],
  ],
  CO: [
    ['01-01', 'Año Nuevo'],
    [-2, 'Viernes Santo'],
    ['05-01', 'Día del Trabajo'],
    ['07-20', 'Día de la Independencia'],
    ['08-07', 'Batalla de Boyacá'],
    ['12-08', 'Inmaculada Concepción'],
    ['12-25', 'Navidad'],
  ],
  CL: [
    ['01-01', 'Año Nuevo'],
    [-2, 'Viernes Santo'],
    ['05-01', 'Día del Trabajo'],
    ['09-18', 'Independencia Nacional'],
    ['09-19', 'Glorias del Ejército'],
    ['12-25', 'Navidad'],
  ],
  PE: [
    ['01-01', 'Año Nuevo'],
    [-2, 'Viernes Santo'],
    ['05-01', 'Día del Trabajo'],
    ['07-28', 'Fiestas Patrias'],
    ['07-29', 'Fiestas Patrias'],
    ['12-25', 'Navidad'],
  ],
  US: [
    ['01-01', "New Year's Day"],
    ['07-04', 'Independence Day'],
    ['12-25', 'Christmas Day'],
  ],
  GB: [
    ['01-01', "New Year's Day"],
    [-2, 'Good Friday'],
    ['12-25', 'Christmas Day'],
    ['12-26', 'Boxing Day'],
  ],
  FR: [
    ['01-01', 'Jour de l’an'],
    [1, 'Lundi de Pâques'],
    ['05-01', 'Fête du Travail'],
    ['07-14', 'Fête nationale'],
    ['08-15', 'Assomption'],
    ['11-01', 'Toussaint'],
    ['11-11', 'Armistice'],
    ['12-25', 'Noël'],
  ],
  DE: [
    ['01-01', 'Neujahr'],
    [-2, 'Karfreitag'],
    [1, 'Ostermontag'],
    ['05-01', 'Tag der Arbeit'],
    ['10-03', 'Tag der Deutschen Einheit'],
    ['12-25', 'Weihnachten'],
    ['12-26', 'Weihnachten'],
  ],
  IT: [
    ['01-01', 'Capodanno'],
    ['01-06', 'Epifania'],
    [1, 'Pasquetta'],
    ['04-25', 'Festa della Liberazione'],
    ['05-01', 'Festa del Lavoro'],
    ['06-02', 'Festa della Repubblica'],
    ['08-15', 'Ferragosto'],
    ['11-01', 'Ognissanti'],
    ['12-08', 'Immacolata'],
    ['12-25', 'Natale'],
    ['12-26', 'Santo Stefano'],
  ],
  PT: [
    ['01-01', 'Ano Novo'],
    [-2, 'Sexta-feira Santa'],
    ['04-25', 'Dia da Liberdade'],
    ['05-01', 'Dia do Trabalhador'],
    ['06-10', 'Dia de Portugal'],
    ['08-15', 'Assunção'],
    ['10-05', 'Implantação da República'],
    ['11-01', 'Todos os Santos'],
    ['12-01', 'Restauração da Independência'],
    ['12-08', 'Imaculada Conceição'],
    ['12-25', 'Natal'],
  ],
};

/** Nombre del país para el ajuste («Festivos de España»). */
export const COUNTRY_NAMES: Record<string, string> = {
  ES: 'España',
  MX: 'México',
  AR: 'Argentina',
  CO: 'Colombia',
  CL: 'Chile',
  PE: 'Perú',
  US: 'Estados Unidos',
  GB: 'Reino Unido',
  FR: 'Francia',
  DE: 'Alemania',
  IT: 'Italia',
  PT: 'Portugal',
};

/** País de una configuración regional («es-ES» → «ES»); null si no se sabe. */
export function regionOf(locale: string | null | undefined): string | null {
  const m = /[-_]([A-Za-z]{2})(?:$|[-_@])/.exec(locale ?? '');
  return m ? m[1].toUpperCase() : null;
}

/**
 * Festivo nacional de ese día en el país del móvil, o null. Si el país no está en la tabla, solo
 * Año Nuevo.
 */
export function countryHoliday(date: ISODate, country: string | null): string | null {
  const list = (country && COUNTRY[country]) || [['01-01', 'Año Nuevo'] as CountryHoliday];
  const easter = easterSunday(Number(date.slice(0, 4)));
  for (const [when, name] of list) {
    if (typeof when === 'number' ? addDays(easter, when) === date : when === md(date)) {
      return name;
    }
  }
  return null;
}

// ---------- El disfraz del día

export type FestiveSettings = {
  source: HolidaySource;
  /** Festivos del calendario del móvil (con source «calendar»). */
  holidays?: Holiday[];
  /** País del móvil (con source «country»). */
  country?: string | null;
  festivals: Set<FestivalId>;
  context?: FestiveContext;
};

/** El festivo de ese día según la fuente elegida, o null. */
export function holidayOn(date: ISODate, s: FestiveSettings): string | null {
  if (s.source === 'off') return null;
  if (s.source === 'calendar') {
    // Sin festivos leídos (sin permiso o sin calendario): la tabla del país (SB5.1 A).
    if (s.holidays && s.holidays.length > 0) {
      return s.holidays.find((h) => h.date === date)?.name ?? null;
    }
  }
  return countryHoliday(date, s.country ?? null);
}

/** El disfraz de ese día, o null si no hay fiesta. Primero el festivo; luego las elegidas. */
export function festiveCostume(date: ISODate, s: FestiveSettings): Costume | null {
  const holiday = holidayOn(date, s);
  if (holiday) return holidayCostume(holiday);
  const ctx = s.context ?? {};
  for (const id of PRIORITY) {
    if (!s.festivals.has(id)) continue;
    const f = FESTIVALS.find((x) => x.id === id)!;
    if (f.active(date, ctx)) return f.costume;
  }
  return null;
}

export const COSTUME_LABELS: Record<Costume, string> = {
  christmas: 'gorro de Navidad',
  newYear: 'gorro de fiesta',
  kings: 'corona',
  carnival: 'antifaz',
  valentine: 'corazones',
  halloween: 'sombrero de bruja',
  muertos: 'corona de flores de cempasúchil',
  anniversary: 'tarta con vela',
  women: 'lazo violeta',
  earth: 'hojita en la chimenea',
  pride: 'banderín arcoíris',
  easter: 'huevo pintado',
  lantern: 'farolillo',
  lights: 'guirnalda de luces',
  diya: 'lamparita de aceite',
  holi: 'manchas de colores',
  lunarLantern: 'farolillo rojo',
  nowruz: 'brotes verdes',
  ...(Object.fromEntries(INTL_DAYS.map((d) => [d.id, d.symbolLabel])) as Record<IntlDayId, string>),
};

/** Texto del ajuste: qué lleva hoy o de dónde salen las fiestas. */
export function festiveHelp(today: ISODate, s: FestiveSettings): string {
  const now = festiveCostume(today, s);
  const holiday = holidayOn(today, s);
  if (now) {
    return holiday
      ? `Hoy lleva ${COSTUME_LABELS[now]}: ${holiday}.`
      : `Hoy lleva ${COSTUME_LABELS[now]}.`;
  }
  return 'Se viste en los festivos de tu calendario y en las fiestas que elijas.';
}

/**
 * Saludo del widget en cada fiesta (0.105, WG1 D). Se cuida qué se felicita: las fiestas de
 * celebración llevan «¡Feliz…!», y los días de reivindicación o recuerdo (8M, Día de la Tierra,
 * Orgullo, Día de Muertos) solo se nombran. Un festivo del calendario se nombra tal cual, sin
 * felicitar, porque no sabemos qué se conmemora.
 */
export const FESTIVAL_GREETINGS: Record<FestivalId, string> = {
  newYear: '¡Feliz Año Nuevo!',
  valentine: '¡Feliz San Valentín!',
  carnival: '¡Feliz Carnaval!',
  halloween: '¡Feliz Halloween!',
  muertos: 'Día de Muertos',
  anniversary: '¡Feliz aniversario del hogar!',
  women: '8M · Día Internacional de las Mujeres',
  earth: 'Día de la Tierra',
  pride: 'Mes del Orgullo',
  christmas: '¡Felices fiestas!',
  kings: '¡Feliz Día de Reyes!',
  orthodoxChristmas: '¡Felices fiestas!',
  easter: '¡Felices Pascuas!',
  ramadan: 'Ramadán Kareem',
  eidFitr: 'Eid Mubarak',
  eidAdha: 'Eid Mubarak',
  diwali: '¡Feliz Diwali!',
  holi: '¡Feliz Holi!',
  lunarNewYear: '¡Feliz Año Nuevo lunar!',
  nowruz: '¡Feliz Nowruz!',
  // Los días internacionales se nombran, sin felicitar.
  ...(Object.fromEntries(INTL_DAYS.map((d) => [d.id, d.label])) as Record<IntlDayId, string>),
};

/** El saludo de hoy, o null si no toca disfraz (misma regla que {@link festiveCostume}). */
export function festiveGreeting(date: ISODate, s: FestiveSettings): string | null {
  const holiday = holidayOn(date, s);
  if (holiday) return holiday;
  const ctx = s.context ?? {};
  for (const id of PRIORITY) {
    if (!s.festivals.has(id)) continue;
    const f = FESTIVALS.find((x) => x.id === id)!;
    if (f.active(date, ctx)) return FESTIVAL_GREETINGS[id];
  }
  return null;
}

/** Ajustes › Días internacionales (ID3 A): apagados de entrada; el interruptor los enciende todos. */
export function setIntlDays(set: Set<FestivalId>, on: boolean): Set<FestivalId> {
  const next = new Set(set);
  for (const id of INTL_DAY_IDS) {
    if (on) next.add(id);
    else next.delete(id);
  }
  return next;
}

export function anyIntlDay(set: Set<FestivalId>): boolean {
  return INTL_DAY_IDS.some((id) => set.has(id));
}
