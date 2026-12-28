/**
 * Importar tareas (0.95, QD1): de una lista pegada (una tarea por línea) o de un archivo CSV
 * (el que exporta Hogarín u otra hoja de cálculo) saca las tareas que se propondrán crear. No
 * crea nada: la pantalla enseña la propuesta y se confirma.
 */
import type { ISODate } from './dates';
import { similarTitles } from './duplicates';
import { fold, parseQuickTask, QUICK_DEFAULT_DAYS } from './quickAdd';
import { ROOM_TEMPLATES, type Intensity, type RoomType } from './templates';

export const IMPORT_MAX = 200;

export type ImportRoom = { id: string; name: string };

export type ImportItem = {
  title: string;
  /** Habitación que ya existe, o null si hay que crearla (`newRoom`). */
  roomId: string | null;
  /** Nombre de la habitación nueva que se creará. */
  newRoom: string | null;
  frequencyDays: number;
  recurrence: string | null;
  oneOff: boolean;
  date: ISODate | null;
  intensity: Intensity;
  minutes: number | null;
  note: string | null;
  /** No decía cada cuánto: se usa la de una tarea parecida de las plantillas o semanal. */
  guessed: boolean;
};

export type ImportResult = { items: ImportItem[]; skipped: number };

/** Tipo de habitación por su nombre («Baño 2» → baño); si no se reconoce, «otra». */
export function roomTypeFor(name: string): RoomType {
  const f = fold(name);
  const hit = ROOM_TEMPLATES.find((r) => f.startsWith(fold(r.name)));
  return hit ? hit.type : 'otra';
}

function templateFor(title: string) {
  for (const r of ROOM_TEMPLATES) {
    const t = r.tasks.find((x) => similarTitles(x.title, title));
    if (t) return t;
  }
  return null;
}

function resolveRoom(name: string | null, rooms: ImportRoom[], fallback: string) {
  if (!name?.trim()) return { roomId: fallback, newRoom: null };
  const clean = name.trim().replace(/\s+/g, ' ').slice(0, 40);
  const hit = rooms.find((r) => fold(r.name) === fold(clean));
  return hit ? { roomId: hit.id, newRoom: null } : { roomId: null, newRoom: clean };
}

function itemFrom(
  text: string,
  roomName: string | null,
  today: ISODate,
  rooms: ImportRoom[],
  fallback: string,
  extra: { days?: number | null; minutes?: number | null; note?: string | null } = {},
): ImportItem | null {
  const q = parseQuickTask(text, today, rooms);
  const title = q.title.slice(0, 80);
  if (!title) return null;
  const tpl = templateFor(title);
  const said = q.frequencyDays !== QUICK_DEFAULT_DAYS || /\bcada\b|seman/.test(fold(text));
  const explicitDays = extra.days && extra.days >= 1 && extra.days <= 365 ? extra.days : null;
  const guessed = !explicitDays && !said && !q.oneOff && !q.recurrence;
  const room = roomName
    ? resolveRoom(roomName, rooms, fallback)
    : { roomId: q.roomId ?? fallback, newRoom: null };
  return {
    title,
    ...room,
    frequencyDays:
      explicitDays ?? (guessed ? (tpl?.frequencyDays ?? QUICK_DEFAULT_DAYS) : q.frequencyDays),
    recurrence: explicitDays ? null : q.recurrence,
    oneOff: explicitDays ? false : q.oneOff,
    date: explicitDays ? null : q.date,
    intensity: tpl?.intensity ?? 2,
    minutes: extra.minutes && extra.minutes >= 1 && extra.minutes <= 1440 ? extra.minutes : null,
    note: extra.note?.trim() ? extra.note.trim().slice(0, 500) : null,
    guessed,
  };
}

/**
 * Una tarea por línea. Delante puede ir la habitación con dos puntos («Baño: limpiar el
 * váter cada semana»); se quitan viñetas, números y casillas de otras apps («- [ ] …», «1. …»).
 */
export function parseTaskList(
  text: string,
  today: ISODate,
  rooms: ImportRoom[],
  fallbackRoomId: string,
): ImportResult {
  const items: ImportItem[] = [];
  let skipped = 0;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw
      .replace(/^\s*([-*•·–]|\d+[.)]|\[[ xX]?\]|☐|☑|✓|✔)\s*/, '')
      .replace(/^\s*\[[ xX]?\]\s*/, '')
      .trim();
    if (!line) continue;
    if (items.length >= IMPORT_MAX) {
      skipped++;
      continue;
    }
    const m = /^([^:]{1,40}):\s*(.+)$/.exec(line);
    const item = m
      ? itemFrom(m[2], m[1], today, rooms, fallbackRoomId)
      : itemFrom(line, null, today, rooms, fallbackRoomId);
    if (item) items.push(item);
    else skipped++;
  }
  return { items, skipped };
}

/** Separa una línea CSV (con comillas) por `sep`. */
function splitCsv(line: string, sep: string): string[] {
  const out: string[] = [];
  let cur = '';
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (quoted) {
      if (c === '"' && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (c === '"') quoted = false;
      else cur += c;
    } else if (c === '"') quoted = true;
    else if (c === sep) {
      out.push(cur);
      cur = '';
    } else cur += c;
  }
  out.push(cur);
  // Hogarín antepone «'» a lo que parecería una fórmula al exportar.
  return out.map((v) => v.trim().replace(/^'(?=[=+\-@])/, ''));
}

const HEAD = {
  title: /^(tarea|titulo|nombre|title|task|chore)s?$/,
  room: /^(habitacion|estancia|zona|room|area)(es|s)?$/,
  days: /^(cada|cada \(dias\)|frecuencia|dias|frequency|every|cada cuanto)$/,
  minutes: /^(minutos|min|duracion|minutes)$/,
  note: /^(nota|notas|note|notes)$/,
};

/**
 * CSV con cabecera: la de Hogarín (sección «Tareas»: Habitación;Tarea;Cada (días);Minutos;Nota)
 * u otra con columnas parecidas. Separador «;» o «,». Si no hay cabecera reconocible, la
 * primera columna es la tarea y se lee como una lista. null si no hay ninguna tarea.
 */
export function parseTaskCsv(
  text: string,
  today: ISODate,
  rooms: ImportRoom[],
  fallbackRoomId: string,
): ImportResult {
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/);
  // Primero cabeceras de varias columnas: en el CSV de Hogarín, «Tareas» sola es el título de
  // la sección y la cabecera es la línea siguiente.
  for (const minCols of [2, 1])
    for (let i = 0; i < lines.length; i++) {
      const sep =
        (lines[i].match(/;/g)?.length ?? 0) >= (lines[i].match(/,/g)?.length ?? 0) ? ';' : ',';
      const cols = splitCsv(lines[i], sep).map((c) => fold(c));
      if (cols.length < minCols) continue;
      const at = (re: RegExp) => cols.findIndex((c) => re.test(c));
      const t = at(HEAD.title);
      if (t < 0) continue;
      const r = at(HEAD.room);
      const d = at(HEAD.days);
      const mi = at(HEAD.minutes);
      const no = at(HEAD.note);
      const items: ImportItem[] = [];
      let skipped = 0;
      for (const line of lines.slice(i + 1)) {
        if (!line.trim()) break; // fin de la sección (el CSV de Hogarín separa con una línea vacía)
        if (items.length >= IMPORT_MAX) {
          skipped++;
          continue;
        }
        const v = splitCsv(line, sep);
        const num = (k: number) => (k >= 0 ? parseInt(v[k] ?? '', 10) : NaN);
        const item = itemFrom(
          v[t] ?? '',
          r >= 0 ? (v[r] ?? null) : null,
          today,
          rooms,
          fallbackRoomId,
          {
            days: Number.isNaN(num(d)) ? null : num(d),
            minutes: Number.isNaN(num(mi)) ? null : num(mi),
            note: no >= 0 ? v[no] : null,
          },
        );
        if (item) items.push(item);
        else skipped++;
      }
      // Una sección vacía (p. ej. «Personas: Nombre» del CSV de Hogarín) no vale: sigue buscando.
      if (items.length > 0) return { items, skipped };
    }
  // Sin cabecera: primera columna de cada línea.
  const firsts = lines.map((l) => splitCsv(l, l.includes(';') ? ';' : ',')[0] ?? '').join('\n');
  return parseTaskList(firsts, today, rooms, fallbackRoomId);
}

/** ¿Ya hay una tarea parecida en esa habitación (o entre las importadas)? */
export function isDuplicate(
  item: ImportItem,
  existing: { title: string; roomId: string }[],
): boolean {
  return existing.some(
    (e) => (item.roomId === null || e.roomId === item.roomId) && similarTitles(e.title, item.title),
  );
}
