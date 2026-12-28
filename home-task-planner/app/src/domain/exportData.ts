/**
 * Exportar mis datos (0.66, RGPD arts. 15 y 20): lo del hogar en un formato legible, para leerlo
 * o llevarlo a otra app. No es la copia de seguridad (que va cifrada y se vuelve a cargar).
 * Trabaja sobre las filas de la copia (`Snapshot['tables']`) y deja fuera lo borrado.
 */
type Row = Record<string, unknown>;
/** «2027-01-08 16:00» si la ausencia tiene hora ese día (0.96). */
function withTime(day: string, minutes: unknown): string {
  if (typeof minutes !== 'number' || !Number.isFinite(minutes)) return day;
  const m = Math.max(0, Math.min(1440, Math.round(minutes)));
  return `${day} ${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

export type ExportTables = Record<string, Row[]>;
export type ExportFormat = 'csv' | 'json';

export type ExportSection = { key: string; title: string; columns: string[]; rows: string[][] };

const live = (rows: Row[] | undefined) => (rows ?? []).filter((r) => r.deleted_at == null);
const str = (v: unknown) => (v == null ? '' : String(v));
const byId = (rows: Row[] | undefined) => new Map((rows ?? []).map((r) => [str(r.id), r]));
const euros = (cents: unknown) =>
  typeof cents === 'number' ? (cents / 100).toFixed(2).replace('.', ',') : '';

/** Las secciones del archivo, en el orden en que se leen. */
export function exportSections(t: ExportTables): ExportSection[] {
  const members = byId(t.members);
  const rooms = byId(t.rooms);
  const tasks = byId(t.tasks);
  const name = (id: unknown) => str(members.get(str(id))?.name);
  const whoDid = new Map<string, string[]>();
  for (const cm of t.completion_members ?? []) {
    const list = whoDid.get(str(cm.completion_id)) ?? [];
    list.push(name(cm.member_id));
    whoDid.set(str(cm.completion_id), list);
  }
  const routineTasks = live(t.routine_tasks);
  return [
    {
      key: 'personas',
      title: 'Personas',
      columns: ['Nombre'],
      rows: live(t.members).map((m) => [str(m.name)]),
    },
    {
      key: 'tareas',
      title: 'Tareas',
      columns: ['Habitación', 'Tarea', 'Cada (días)', 'Minutos', 'Nota'],
      rows: live(t.tasks).map((k) => [
        str(rooms.get(str(k.room_id))?.name),
        str(k.title),
        str(k.frequency_days),
        str(k.est_minutes),
        str(k.note),
      ]),
    },
    {
      key: 'historial',
      title: 'Lo hecho',
      columns: ['Día', 'Tarea', 'Minutos', 'Quién'],
      rows: live(t.completions)
        .sort((a, b) => str(a.done_on).localeCompare(str(b.done_on)))
        .map((c) => [
          str(c.done_on),
          str(tasks.get(str(c.task_id))?.title),
          str(c.minutes),
          (whoDid.get(str(c.id)) ?? []).join(' y '),
        ]),
    },
    {
      key: 'rutinas',
      title: 'Rutinas',
      columns: ['Rutina', 'Tareas'],
      rows: live(t.routines).map((r) => [
        str(r.name),
        routineTasks
          .filter((x) => x.routine_id === r.id)
          .map((x) => str(tasks.get(str(x.task_id))?.title))
          .join(' · '),
      ]),
    },
    {
      key: 'ausencias',
      title: 'Ausencias',
      columns: ['Quién', 'Desde', 'Hasta'],
      rows: live(t.absences).map((a) => [
        a.member_id ? name(a.member_id) : 'Todo el hogar',
        // Por horas (0.96): la hora de salida y de vuelta junto al día.
        withTime(str(a.start_date), a.start_time),
        withTime(str(a.end_date), a.end_time),
      ]),
    },
    {
      key: 'gastos',
      title: 'Gastos',
      columns: ['Día', 'Concepto', 'Euros', 'Pagó'],
      rows: live(t.expenses).map((e) => [
        str(e.spent_on),
        str(e.concept),
        euros(e.cost_cents),
        name(e.paid_by),
      ]),
    },
    {
      // Lo que no se ve (0.99, QE1).
      key: 'no-se-ve',
      title: 'Lo que no se ve',
      columns: ['Día', 'Qué', 'Minutos', 'Quién'],
      rows: live(t.extra_work).map((e) => [
        str(e.done_on),
        str(e.title),
        str(e.minutes),
        name(e.member_id),
      ]),
    },
  ];
}

/** Recuentos para «Qué incluye». */
export function exportCounts(t: ExportTables) {
  const n = (k: string) => live(t[k]).length;
  return [
    { label: 'Tareas y habitaciones', count: n('tasks') + n('rooms') },
    { label: 'Lo hecho (historial)', count: n('completions') },
    { label: 'Rutinas y avisos', count: n('routines') + n('task_reminders') },
    { label: 'Ausencias', count: n('absences') },
    { label: 'Gastos', count: n('expenses') },
    { label: 'Lo que no se ve', count: n('extra_work') },
  ];
}

/** Un campo CSV: entre comillas si hace falta; sin fórmulas (una celda que empieza por = + - @). */
export function csvCell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[";\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

/** Hoja de cálculo: secciones separadas por una línea en blanco, con «;» (Excel en español). */
export function exportCsv(t: ExportTables): string {
  const lines: string[] = [];
  for (const s of exportSections(t)) {
    if (lines.length) lines.push('');
    lines.push(csvCell(s.title));
    lines.push(s.columns.map(csvCell).join(';'));
    for (const r of s.rows) lines.push(r.map(csvCell).join(';'));
  }
  // La marca BOM hace que Excel lea bien las tildes.
  return '\uFEFF' + lines.join('\r\n') + '\r\n';
}

/** JSON legible: cada sección es una lista de objetos con nombres de columna en español. */
export function exportJson(t: ExportTables, exportedAt: string): string {
  const out: Record<string, unknown> = { app: 'Hogarín', exportado: exportedAt };
  for (const s of exportSections(t)) {
    out[s.key] = s.rows.map((r) => Object.fromEntries(s.columns.map((c, i) => [c, r[i]])));
  }
  return JSON.stringify(out, null, 2);
}
