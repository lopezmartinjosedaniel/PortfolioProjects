import { csvCell, exportCounts, exportCsv, exportJson, exportSections } from '../exportData';

const tables = {
  members: [
    { id: 'm1', name: 'Ana' },
    { id: 'm2', name: 'Luis' },
  ],
  rooms: [{ id: 'r1', name: 'Cocina' }],
  tasks: [
    { id: 't1', room_id: 'r1', title: 'Fregar', frequency_days: 1, est_minutes: 15, note: null },
    { id: 't2', room_id: 'r1', title: 'Vieja', deleted_at: '2026-01-01' },
  ],
  completions: [
    { id: 'c2', task_id: 't1', done_on: '2026-12-02', minutes: 10 },
    { id: 'c1', task_id: 't1', done_on: '2026-12-01', minutes: 12 },
  ],
  completion_members: [
    { completion_id: 'c1', member_id: 'm1' },
    { completion_id: 'c1', member_id: 'm2' },
  ],
  expenses: [
    { id: 'e1', spent_on: '2026-12-03', concept: '=SUM(A1)', cost_cents: 1250, paid_by: 'm2' },
  ],
  absences: [{ id: 'a1', member_id: null, start_date: '2026-12-24', end_date: '2026-12-25' }],
};

describe('exportar mis datos', () => {
  it('deja fuera lo borrado y pone nombres en lugar de ids', () => {
    const s = exportSections(tables);
    expect(s.find((x) => x.key === 'tareas')?.rows).toEqual([['Cocina', 'Fregar', '1', '15', '']]);
    expect(s.find((x) => x.key === 'historial')?.rows).toEqual([
      ['2026-12-01', 'Fregar', '12', 'Ana y Luis'],
      ['2026-12-02', 'Fregar', '10', ''],
    ]);
    expect(s.find((x) => x.key === 'ausencias')?.rows[0][0]).toBe('Todo el hogar');
  });

  it('cuenta lo que incluye', () => {
    expect(exportCounts(tables)[0]).toEqual({ label: 'Tareas y habitaciones', count: 2 });
  });

  it('el CSV no deja pasar fórmulas y entrecomilla lo necesario', () => {
    expect(csvCell('=SUM(A1)')).toBe("'=SUM(A1)");
    expect(csvCell('a;b')).toBe('"a;b"');
    expect(csvCell('di "hola"')).toBe('"di ""hola"""');
    const csv = exportCsv(tables);
    expect(csv.startsWith('\uFEFFPersonas')).toBe(true);
    expect(csv).toContain("2026-12-03;'=SUM(A1);12,50;Luis");
  });

  it('el JSON usa los nombres de las columnas', () => {
    const json = JSON.parse(exportJson(tables, '2026-12-24T10:00:00.000Z'));
    expect(json.gastos[0]).toEqual({
      Día: '2026-12-03',
      Concepto: '=SUM(A1)',
      Euros: '12,50',
      Pagó: 'Luis',
    });
  });
});
