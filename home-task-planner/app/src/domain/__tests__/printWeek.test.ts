import type { Occurrence } from '../forecast';
import { weekGrid, weekHtml, weekRangeLabel } from '../printWeek';

const occ = (taskId: string, date: string, who: Occurrence['who']): Occurrence => ({
  taskId,
  date,
  first: true,
  overdue: false,
  pinned: false,
  timeMinutes: null,
  estMinutes: 10,
  who,
});

describe('imprimir la semana (0.95, QD2)', () => {
  it('pone el rango de la semana', () => {
    expect(weekRangeLabel('2027-01-04')).toBe('del 4 al 10 de enero');
    expect(weekRangeLabel('2026-12-28')).toBe('del 28 de diciembre al 3 de enero');
  });

  it('una fila por persona, juntos en las dos y «Quien pueda» para la rotación', () => {
    const people = [
      { id: 'ana', name: 'Ana' },
      { id: 'luis', name: 'Luis' },
    ];
    const tasks = [
      { id: 'f', title: 'Fregar' },
      { id: 'c', title: 'Compra' },
      { id: 'b', title: 'Baño <grande>' },
    ];
    const rows = weekGrid(
      '2027-01-04',
      [
        occ('f', '2027-01-04', { kind: 'member', memberId: 'ana' }),
        occ('c', '2027-01-09', { kind: 'joint' }),
        occ('b', '2027-01-05', { kind: 'rotation' }),
        occ('f', '2027-01-11', { kind: 'member', memberId: 'ana' }),
      ],
      people,
      tasks,
    );
    expect(rows.map((r) => r.name)).toEqual(['Ana', 'Luis', 'Quien pueda']);
    expect(rows[0].days[0]).toEqual(['Fregar']);
    expect(rows[1].days[5]).toEqual(['Compra (en común)']);
    const html = weekHtml({ householdName: 'Casa', monday: '2027-01-04', rows, checkboxes: true });
    expect(html).toContain('☐ Fregar');
    expect(html).toContain('Baño &lt;grande&gt;');
    expect(html).toContain('size: A4 landscape');
  });
});
