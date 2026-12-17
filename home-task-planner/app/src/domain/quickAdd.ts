/**
 * Añadir rápido (espec. HU4.7, 0.33): de una frase como «Regar las plantas cada 3 días en la
 * terraza» saca el nombre, cuándo toca y la habitación. Lo que no entiende se queda en el
 * nombre; por defecto, semanal.
 */
import { addDays, formatRelativeDay, type ISODate } from './dates';
import { formatRecurrence, parseRecurrence, recurrenceLabel } from './recurrence';
import { frequencyLabel } from './schedule';
import { weekdayIndex } from './time';

export type QuickTask = {
  title: string;
  frequencyDays: number;
  recurrence: string | null;
  oneOff: boolean;
  date: ISODate | null;
  roomId: string | null;
};

export const QUICK_DEFAULT_DAYS = 7;

/** Sin tildes y en minúsculas, para comparar. */
export const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

const WEEKDAYS = ['lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado', 'domingo'];
const WD = '(lunes|martes|miercoles|jueves|viernes|sabados?|domingos?)';
const NUMBERS: Record<string, number> = {
  un: 1,
  una: 1,
  uno: 1,
  dos: 2,
  tres: 3,
  cuatro: 4,
  cinco: 5,
  seis: 6,
  siete: 7,
  ocho: 8,
  nueve: 9,
  diez: 10,
  quince: 15,
};
const num = (s: string) => NUMBERS[s] ?? parseInt(s, 10);
const N = '(\\d{1,3}|un|una|uno|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|quince)';
const wdIndex = (s: string) => WEEKDAYS.indexOf(s.replace(/^(sabado|domingo)s$/, '$1'));

type Rule = { re: RegExp; apply: (m: RegExpMatchArray, today: ISODate) => Partial<QuickTask> };

const periodic = (days: number): Partial<QuickTask> => ({ frequencyDays: days });
const once = (date: ISODate | null): Partial<QuickTask> => ({ oneOff: true, date });

/** Próximo día de la semana `wd` (hoy no cuenta: «el lunes» siendo lunes es el que viene). */
function nextWeekday(today: ISODate, wd: number): ISODate {
  const diff = (wd - weekdayIndex(today) + 7) % 7 || 7;
  return addDays(today, diff);
}

// Del más concreto al más general; cada regla se aplica una vez y su texto se quita del nombre.
const RULES: Rule[] = [
  {
    re: /\b(cada|todos los) dias?\b|\ba diario\b|\bdiariamente\b|\bdiaria\b/,
    apply: () => periodic(1),
  },
  {
    re: new RegExp(`\\bcada ${N} (dias?|semanas?|mes(es)?)\\b`),
    apply: (m) => {
      const n = num(m[1]);
      const unit = m[2].startsWith('dia') ? 1 : m[2].startsWith('semana') ? 7 : 30;
      return periodic(Math.min(365, Math.max(1, n * unit)));
    },
  },
  {
    re: /\bcada (semana)\b|\bsemanal(mente)?\b|\buna vez (a|por) semana\b/,
    apply: () => periodic(7),
  },
  { re: /\bcada quincena\b|\bquincenal(mente)?\b/, apply: () => periodic(14) },
  { re: /\bcada mes\b|\bmensual(mente)?\b|\buna vez al mes\b/, apply: () => periodic(30) },
  {
    re: /\b(de lunes a viernes|entre semana|laborables)\b/,
    apply: () => ({ recurrence: formatRecurrence({ kind: 'weekdays', days: [0, 1, 2, 3, 4] }) }),
  },
  {
    re: /\b(los )?fines de semana\b/,
    apply: () => ({ recurrence: formatRecurrence({ kind: 'weekdays', days: [5, 6] }) }),
  },
  {
    // «los martes y viernes», «cada lunes», «todos los sábados», «lunes, miércoles y viernes»
    re: new RegExp(`\\b(los|cada|todos los) ${WD}((, | y | e )(los )?${WD})*\\b`),
    apply: (m) => {
      const days = [...m[0].matchAll(new RegExp(WD, 'g'))].map((x) => wdIndex(x[1]));
      return { recurrence: formatRecurrence({ kind: 'weekdays', days: [...new Set(days)] }) };
    },
  },
  { re: /\bpasado manana\b/, apply: (_, t) => once(addDays(t, 2)) },
  { re: /\bmanana\b/, apply: (_, t) => once(addDays(t, 1)) },
  { re: /\bhoy\b/, apply: (_, t) => once(t) },
  {
    re: new RegExp(`\\b(el|este|el proximo) ${WD}\\b`),
    apply: (m, t) => once(nextWeekday(t, wdIndex(m[2]))),
  },
  { re: /\buna (sola )?vez\b|\bsolo una vez\b/, apply: () => once(null) },
];

/**
 * Interpreta la frase. `rooms` para reconocer «en la cocina» / «del baño» (al final o en
 * medio); si no nombra ninguna, `roomId` queda null y se usa la que toque por defecto.
 */
export function parseQuickTask(
  text: string,
  today: ISODate,
  rooms: { id: string; name: string }[],
): QuickTask {
  // Se trabaja sobre la versión sin tildes, pero se recorta el original por las mismas
  // posiciones (quitar tildes con NFD + filtro no cambia la longitud de las letras españolas
  // en NFC, así que se compara letra a letra).
  let original = text.normalize('NFC').replace(/\s+/g, ' ').trim();
  let folded = fold(original);
  const result: QuickTask = {
    title: '',
    frequencyDays: QUICK_DEFAULT_DAYS,
    recurrence: null,
    oneOff: false,
    date: null,
    roomId: null,
  };
  const cut = (start: number, end: number) => {
    original = `${original.slice(0, start)} ${original.slice(end)}`;
    folded = `${folded.slice(0, start)} ${folded.slice(end)}`;
  };

  // Habitación: la de nombre más largo que aparezca tras «en/del/de la…».
  const byLength = [...rooms].sort((a, b) => b.name.length - a.name.length);
  for (const r of byLength) {
    const name = fold(r.name).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const m = new RegExp(`\\b(en|del|de|para)( (el|la|los|las))? ${name}\\b`).exec(folded);
    if (m && m.index !== undefined) {
      result.roomId = r.id;
      cut(m.index, m.index + m[0].length);
      break;
    }
  }

  let when = false;
  for (const rule of RULES) {
    const m = rule.re.exec(folded);
    if (!m || m.index === undefined) continue;
    // Una sola indicación de cuándo: la primera que se entiende manda.
    if (!when) {
      Object.assign(result, rule.apply(m, today));
      when = true;
    }
    cut(m.index, m.index + m[0].length);
  }
  if (result.oneOff || result.recurrence) result.frequencyDays = 1;

  const title = original
    .replace(/\s+/g, ' ')
    .replace(/\s+([,.;:])/g, '$1')
    .replace(/^[\s,.;:-]+|[\s,.;:-]+$/g, '')
    .trim();
  result.title = title ? title[0].toLocaleUpperCase('es') + title.slice(1) : '';
  return result;
}

/** «Cada 3 días», «Los martes y viernes», «Una vez, mañana». */
export function quickWhenLabel(q: QuickTask, today: ISODate): string {
  if (q.oneOff)
    return q.date ? `Una vez, ${formatRelativeDay(q.date, today)}` : 'Una vez, sin fecha';
  const pattern = parseRecurrence(q.recurrence);
  return pattern ? recurrenceLabel(pattern) : frequencyLabel(q.frequencyDays);
}
