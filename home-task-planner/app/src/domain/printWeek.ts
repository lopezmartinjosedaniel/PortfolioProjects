/**
 * Imprimir la semana (0.95, QD2): una hoja A4 apaisada con una fila por persona y una columna
 * por día; cada tarea con una casilla para marcarla a mano. HTML puro (lo convierte en PDF la
 * ventana de imprimir de Android).
 */
import { addDays, type ISODate } from './dates';
import type { Occurrence } from './forecast';

export type PrintPerson = { id: string; name: string };
export type PrintTask = { id: string; title: string };

const DAY_NAMES = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
const MONTHS = [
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
];

export const escapeHtml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const dayNum = (d: ISODate) => Number(d.slice(8, 10));
const monthName = (d: ISODate) => MONTHS[Number(d.slice(5, 7)) - 1];

/** «del 4 al 10 de enero», «del 28 de diciembre al 3 de enero». */
export function weekRangeLabel(monday: ISODate): string {
  const sunday = addDays(monday, 6);
  return monthName(monday) === monthName(sunday)
    ? `del ${dayNum(monday)} al ${dayNum(sunday)} de ${monthName(sunday)}`
    : `del ${dayNum(monday)} de ${monthName(monday)} al ${dayNum(sunday)} de ${monthName(sunday)}`;
}

/** Filas de la hoja: una por persona y, si hace falta, «Quien pueda» (rotación sin nadie aún). */
export function weekGrid(
  monday: ISODate,
  occ: Occurrence[],
  people: PrintPerson[],
  tasks: PrintTask[],
): { name: string; days: string[][] }[] {
  const title = new Map(tasks.map((t) => [t.id, t.title]));
  const rows = new Map<string, string[][]>();
  const add = (key: string, i: number, text: string) => {
    const r = rows.get(key) ?? Array.from({ length: 7 }, () => []);
    if (!r[i].includes(text)) r[i].push(text);
    rows.set(key, r);
  };
  for (const o of occ) {
    const i = DAY_NAMES.findIndex((_, k) => addDays(monday, k) === o.date);
    const text = title.get(o.taskId);
    if (i < 0 || !text) continue;
    if (o.who.kind === 'member') add(o.who.memberId, i, text);
    else if (o.who.kind === 'joint') for (const p of people) add(p.id, i, `${text} (en común)`);
    else add('', i, text);
  }
  const out = people
    .filter((p) => rows.has(p.id))
    .map((p) => ({ name: p.name, days: rows.get(p.id)! }));
  if (rows.has('')) out.push({ name: people.length > 1 ? 'Quien pueda' : '', days: rows.get('')! });
  return out;
}

export function weekHtml(input: {
  householdName: string;
  monday: ISODate;
  rows: { name: string; days: string[][] }[];
  checkboxes: boolean;
}): string {
  const { householdName, monday, rows, checkboxes } = input;
  const box = checkboxes ? '☐ ' : '';
  const head = DAY_NAMES.map((d, i) => `<th>${d} ${dayNum(addDays(monday, i))}</th>`).join('');
  const body = rows
    .map(
      (r) =>
        `<tr><th class="who">${escapeHtml(r.name)}</th>${r.days
          .map((d) => `<td>${d.map((t) => `<div>${box}${escapeHtml(t)}</div>`).join('')}</td>`)
          .join('')}</tr>`,
    )
    .join('');
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><style>
@page { size: A4 landscape; margin: 12mm; }
body { font-family: sans-serif; color: #1C2321; }
h1 { font-size: 18pt; margin: 0 0 2pt; }
p { font-size: 9pt; color: #5B6661; margin: 0 0 8pt; }
table { border-collapse: collapse; width: 100%; table-layout: fixed; }
th, td { border: 1px solid #BDB6A8; padding: 4pt; vertical-align: top; font-size: 9pt; }
thead th { background: #EFEAE0; }
th.who { width: 70pt; text-align: left; }
td div { margin-bottom: 3pt; }
</style></head><body>
<h1>Semana ${escapeHtml(weekRangeLabel(monday))} · ${escapeHtml(householdName)}</h1>
<p>${checkboxes ? 'Marca a mano lo que hagas. ' : ''}Lo previsto por Hogarín; puede cambiar si alguien adelanta o aplaza una tarea.</p>
<table><thead><tr><th class="who"></th>${head}</tr></thead><tbody>${body || '<tr><td colspan="8">No hay nada previsto esta semana.</td></tr>'}</tbody></table>
</body></html>`;
}
