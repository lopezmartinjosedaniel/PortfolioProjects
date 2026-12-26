import {
  budgetCandidates,
  pickBatch,
  tasksOfTimeRun,
  timeRunId,
  type BudgetCandidate,
} from '../timeBudget';

const t = (id: string, over: Partial<BudgetCandidate> = {}): BudgetCandidate => ({
  id,
  title: id,
  status: 'today',
  due: '2026-12-24',
  urgency: 1,
  estMinutes: 5,
  doneTodayId: null,
  ...over,
});

describe('Tengo X minutos', () => {
  it('ordena vencidas, de hoy y próximas, y deja fuera lo hecho, lo lejano y lo que espera', () => {
    const list = budgetCandidates(
      [
        t('soon', { status: 'upcoming', due: '2026-12-26' }),
        t('far', { status: 'upcoming', due: '2026-12-30' }),
        t('hoy'),
        t('vencida', { status: 'overdue', due: '2026-12-20' }),
        t('hecha', { doneTodayId: 'c1' }),
        t('espera', { waiting: true }),
      ],
      '2026-12-24',
    );
    expect(list.map((v) => v.id)).toEqual(['vencida', 'hoy', 'soon']);
  });

  it('llena con lo que cabe y salta lo sacado a mano', () => {
    const c = [
      t('a', { estMinutes: 8 }),
      t('b', { estMinutes: 3 }),
      t('c', { estMinutes: 6 }),
      t('d', { estMinutes: 4 }),
    ];
    const r = pickBatch(c, 15, new Set());
    expect(r.chosen.map((v) => v.id)).toEqual(['a', 'b', 'd']);
    expect(r.used).toBe(15);
    expect(r.rows.find((x) => x.task.id === 'c')?.state).toBe('out');
    const r2 = pickBatch(c, 15, new Set(['a']));
    expect(r2.chosen.map((v) => v.id)).toEqual(['b', 'c', 'd']);
    expect(r2.rows[0].state).toBe('removed');
  });

  it('guarda la tanda en el id del recorrido', () => {
    expect(tasksOfTimeRun(timeRunId(['x', 'y']))).toEqual(['x', 'y']);
    expect(tasksOfTimeRun('habitacion:r1')).toBeNull();
    expect(tasksOfTimeRun(null)).toBeNull();
  });
});
