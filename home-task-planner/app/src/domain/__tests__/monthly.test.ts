import type { HistoryRecord } from '../stats';
import {
  formatDuration,
  monthlyMoney,
  monthlyShareText,
  monthlySummary,
  monthRange,
} from '../monthly';

const rec = (over: Partial<HistoryRecord>): HistoryRecord => ({
  id: Math.random().toString(),
  taskId: 't1',
  title: 'Fregar',
  roomName: 'Cocina',
  doneOn: '2026-12-08',
  completedAt: '2026-12-08T10:00:00.000Z',
  minutes: 10,
  timed: false,
  isJoint: false,
  memberIds: ['ana'],
  ...over,
});
const names = new Map([
  ['ana', 'Ana'],
  ['luis', 'Luis'],
]);

describe('resumen del mes', () => {
  it('calcula los límites del mes', () => {
    expect(monthRange('2026-02')).toEqual({ from: '2026-02-01', to: '2026-02-28' });
    expect(monthRange('2028-02').to).toBe('2028-02-29');
    expect(monthRange('2026-12').to).toBe('2026-12-31');
  });

  it('formatea duraciones', () => {
    expect(formatDuration(40)).toBe('40 min');
    expect(formatDuration(120)).toBe('2 h');
    expect(formatDuration(95)).toBe('1 h 35 min');
  });

  it('suma lo del mes, compara con el anterior y saca lo más hecho', () => {
    const s = monthlySummary(
      [
        rec({ doneOn: '2026-12-01', minutes: 30 }),
        rec({ doneOn: '2026-12-01', minutes: 20, memberIds: ['luis'] }),
        rec({ doneOn: '2026-12-08', minutes: 10 }),
        rec({
          doneOn: '2026-12-10',
          taskId: 't2',
          title: 'Baño',
          roomName: 'Baño',
          minutes: 60,
          isJoint: true,
          memberIds: ['ana', 'luis'],
        }),
        rec({ doneOn: '2026-11-30', minutes: 50 }),
        rec({ doneOn: '2027-01-01', minutes: 99 }),
      ],
      ['ana', 'luis'],
      '2026-12',
    );
    expect(s.done).toEqual({ count: 4, minutes: 120 });
    expect(s.previous).toEqual({ count: 1, minutes: 50 });
    expect(s.activeDays).toBe(3);
    expect(s.people[0]).toMatchObject({ id: 'ana', count: 3, minutes: 100, alone: 40 });
    expect(s.people[1]).toMatchObject({ id: 'luis', count: 2, minutes: 80, alone: 20 });
    expect(s.joint).toEqual({ count: 1, minutes: 60 });
    expect(s.topRooms).toEqual([
      { name: 'Baño', minutes: 60 },
      { name: 'Cocina', minutes: 60 },
    ]);
    // Solo las que se hicieron al menos dos veces.
    expect(s.topTasks).toEqual([{ title: 'Fregar', count: 3 }]);
  });

  it('resume los gastos sin contar los pagos entre personas', () => {
    const m = monthlyMoney(
      [
        { costCents: 6000, paidBy: 'ana' },
        { costCents: 2000, paidBy: 'luis' },
        { costCents: null, paidBy: 'luis' },
        { costCents: 1000, paidBy: 'luis', toMemberId: 'ana' },
      ],
      ['ana', 'luis'],
      null,
    );
    expect(m.total).toBe(8000);
    expect(m.count).toBe(2);
    expect(m.missing).toBe(1);
    expect(m.transfers).toEqual([{ from: 'luis', to: 'ana', cents: 1000 }]);
  });

  it('escribe un texto para compartir', () => {
    const s = monthlySummary(
      [
        rec({ doneOn: '2026-12-01', minutes: 90 }),
        rec({ doneOn: '2026-12-02', minutes: 30, memberIds: ['luis'] }),
        rec({ doneOn: '2026-11-02', minutes: 60 }),
      ],
      ['ana', 'luis'],
      '2026-12',
    );
    const m = monthlyMoney([{ costCents: 4000, paidBy: 'ana' }], ['ana', 'luis'], null);
    const text = monthlyShareText(s, names, m, { household: 'Casa', partial: true });
    expect(text).toBe(
      [
        '«Casa» · Resumen de diciembre de 2026 (hasta hoy)',
        '',
        '✅ 2 tareas hechas · 2 h en 2 días',
        '   +1 h que en noviembre',
        '',
        '👥 Reparto',
        '• Ana: 1 h 30 min (75 %), 1 tarea',
        '• Luis: 30 min (25 %), 1 tarea',
        '',
        '🏠 Donde más tiempo: Cocina (2 h)',
        '🔁 Lo más repetido: Fregar (2 veces)',
        '',
        '💶 Gastos: 40,00 € en 1 gasto',
        '• Pagó Ana 40,00 € · Luis 0,00 €',
        '• Para quedar en paz: Luis paga 20,00 € a Ana',
        '',
        'Hecho con Hogarín',
      ].join('\n'),
    );
    // Sin gastos y sin nada hecho.
    const empty = monthlySummary([], ['ana'], '2026-12');
    expect(monthlyShareText(empty, names, null)).toBe(
      'Resumen de diciembre de 2026\n\nNo se ha apuntado ninguna tarea hecha.\n\nHecho con Hogarín',
    );
  });
});
