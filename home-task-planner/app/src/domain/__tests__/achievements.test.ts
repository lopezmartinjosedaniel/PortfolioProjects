import {
  activityBest,
  activitySeries,
  cumulative,
  dayStates,
  houseWeekEnds,
  levelDates,
  routineDays,
  runSeries,
  weekDots,
  progress,
  runs,
  shortNumber,
  demoTotals,
  parseDemo,
  stepValue,
  unlockedIds,
  type TaskHistory,
} from '../achievements';

const task = (over: Partial<TaskHistory>): TaskHistory => ({
  id: 't',
  startDate: '2026-11-30',
  frequencyDays: 2,
  oneOff: false,
  postponedUntil: null,
  pinnedDate: null,
  completions: [],
  ...over,
});
const done = (doneOn: string, prevPostponedUntil: string | null = null) => ({
  doneOn,
  prevPostponedUntil,
  prevPinnedDate: null,
});

describe('logros del hogar', () => {
  it('un día está al día si al acabarlo nada estaba vencido de antes', () => {
    // Cada 2 días desde el 30: toca el 30, se hace el 1 (un día tarde), toca el 3…
    const t = task({ completions: [done('2026-12-01'), done('2026-12-03')] });
    const s = dayStates([t], [], '2026-11-30', '2026-12-06');
    expect([...s.values()]).toEqual([
      'ok', // 30: toca hoy, puede esperar
      'ok', // 1: venció el 30, pero se hizo antes de acabar el día
      'ok', // 2
      'ok', // 3: hecha el día que tocaba
      'ok', // 4
      'ok', // 5: tocaba el 5
      'late', // 6: lleva un día vencida
    ]);
  });

  it('un aplazamiento cuenta como la nueva fecha', () => {
    const t = task({ completions: [done('2026-12-05', '2026-12-05')] });
    const s = dayStates([t], [], '2026-11-30', '2026-12-05');
    expect([...s.values()].every((v) => v === 'ok')).toBe(true);
  });

  it('las vacaciones del hogar ni cuentan ni rompen; las puntuales no cuentan', () => {
    const t = task({ completions: [done('2026-11-30'), done('2026-12-02')] });
    const away = [{ memberId: null, startDate: '2026-12-03', endDate: '2026-12-10' }];
    const s = dayStates(
      [t, task({ id: 'p', oneOff: true, pinnedDate: '2026-11-30' })],
      away,
      '2026-11-30',
      '2026-12-05',
    );
    expect(s.get('2026-12-04')).toBe('off');
    expect(runs(s)).toMatchObject({ current: 3, best: 3, total: 3 });
  });

  it('rachas, mejor racha y semanas impecables', () => {
    const states = new Map<string, 'ok' | 'late' | 'off'>();
    // Lunes 30 nov a domingo 13 dic: la primera semana perfecta, la segunda con un fallo.
    const days = Array.from({ length: 14 }, (_, i) => {
      const d = new Date(Date.UTC(2026, 10, 30 + i));
      return d.toISOString().slice(0, 10);
    });
    days.forEach((d, i) => states.set(d, i === 9 ? 'late' : 'ok'));
    // 0.107 (GM1 A): el primer fallo de la semana es un día de respiro y no rompe la racha.
    expect(runs(states)).toEqual({
      current: 13,
      best: 13,
      total: 13,
      perfectWeeks: 1,
      rests: ['2026-12-09'],
    });
    // Un segundo fallo en la misma semana sí la rompe.
    states.set(days[11], 'late');
    expect(runs(states)).toMatchObject({ current: 2, best: 10, total: 12, rests: ['2026-12-09'] });
  });

  it('el respiro no empieza una racha ni sirve dos veces por semana (GM1 A)', () => {
    const states = new Map<string, 'ok' | 'late' | 'off'>([
      ['2026-12-07', 'late'],
      ['2026-12-08', 'ok'],
      ['2026-12-09', 'late'],
      ['2026-12-10', 'ok'],
      ['2026-12-14', 'late'],
      ['2026-12-15', 'ok'],
    ]);
    const { series, rests } = runSeries(states);
    expect(rests).toEqual(['2026-12-09', '2026-12-14']);
    expect(series.map(([, r]) => r)).toEqual([0, 1, 1, 2, 2, 3]);
  });

  it('puntos de la semana de la racha (LG1 A)', () => {
    const states = new Map<string, 'ok' | 'late' | 'off'>([
      ['2026-12-07', 'ok'],
      ['2026-12-08', 'late'],
      ['2026-12-09', 'off'],
    ]);
    expect(weekDots(states, ['2026-12-08'], '2026-12-10').map((d) => d.dot)).toEqual([
      'ok',
      'rest',
      'off',
      'today',
      'future',
      'future',
      'future',
    ]);
  });

  it('día de cada nivel y series (LG2 A, GM4 A)', () => {
    const line = cumulative([
      ['2026-12-03', 2],
      ['2026-12-01', 3],
      ['2026-12-05', 5],
    ]);
    expect(line).toEqual([
      ['2026-12-01', 3],
      ['2026-12-03', 5],
      ['2026-12-05', 10],
    ]);
    expect(levelDates([1, 5, 10, 20], line)).toEqual([
      '2026-12-01',
      '2026-12-03',
      '2026-12-05',
      null,
    ]);
    expect(activitySeries(['2026-12-01', '2026-12-02', '2026-12-04'])).toEqual([
      ['2026-12-01', 1],
      ['2026-12-02', 2],
      ['2026-12-04', 1],
    ]);
  });

  it('semanas con toda la casa y rutinas acabadas (GM5 A)', () => {
    const recs = [
      { doneOn: '2026-11-30', roomId: 'a' },
      { doneOn: '2026-12-02', roomId: 'b' },
      { doneOn: '2026-12-08', roomId: 'a' },
      { doneOn: '2026-12-15', roomId: 'a' },
      { doneOn: '2026-12-16', roomId: 'b' },
    ];
    // La semana de hoy aún no cuenta.
    expect(houseWeekEnds(recs, ['a', 'b'], '2026-12-17')).toEqual(['2026-12-06']);
    expect(houseWeekEnds(recs, [], '2026-12-17')).toEqual([]);
    const done = new Map([
      ['t1', new Set(['2026-12-01', '2026-12-02'])],
      ['t2', new Set(['2026-12-02'])],
    ]);
    expect(routineDays([{ taskIds: ['t1', 't2'] }, { taskIds: ['t1'] }], done)).toEqual([
      '2026-12-02',
    ]);
  });

  it('los logros de varias personas no salen con una sola (GM5 A)', () => {
    const totals = {
      runs: { current: 0, best: 0, total: 0, perfectWeeks: 0 },
      activityBest: 0,
      completions: 0,
      minutes: 0,
      helped: 6,
      thanks: 30,
    };
    const ids = (shared: boolean) => progress(totals, shared).map((p) => p.family.id);
    expect(ids(true)).toEqual(
      expect.arrayContaining(['mano', 'gracias', 'casa', 'cuidar', 'rutinas']),
    );
    expect(ids(false)).not.toContain('mano');
    expect(ids(false)).not.toContain('gracias');
    expect(progress(totals).find((p) => p.family.id === 'gracias')).toMatchObject({
      value: 30,
      reached: 25,
      next: 100,
    });
  });

  it('constancia: días seguidos con algo hecho', () => {
    expect(activityBest(['2026-12-01', '2026-12-02', '2026-12-02', '2026-12-04'])).toBe(2);
    expect(activityBest([])).toBe(0);
  });

  it('niveles conseguidos y el siguiente', () => {
    const list = progress({
      runs: { current: 8, best: 8, total: 20, perfectWeeks: 0 },
      activityBest: 2,
      completions: 60,
      minutes: 125,
    });
    const aldia = list.find((p) => p.family.id === 'aldia')!;
    expect(aldia).toMatchObject({ value: 8, reached: 7, next: 14 });
    expect(list.find((p) => p.family.id === 'semanas')).toMatchObject({ reached: null, next: 1 });
    expect(list.find((p) => p.family.id === 'horas')).toMatchObject({ value: 2, next: 10 });
    expect(unlockedIds(list)).toEqual(['aldia:3', 'aldia:7', 'tareas:50']);
  });

  it('acorta los números grandes de las insignias', () => {
    expect(shortNumber(365)).toBe('365');
    expect(shortNumber(1000)).toBe('1k');
    expect(shortNumber(2500)).toBe('2,5k');
  });

  it('modo de prueba: valores simulados y pasos de nivel en nivel', () => {
    const t = demoTotals({ aldia: 7, semanas: 1, constancia: 2, tareas: 50, horas: 10 });
    expect(unlockedIds(progress(t))).toEqual([
      'aldia:3',
      'aldia:7',
      'semanas:1',
      'tareas:50',
      'horas:10',
    ]);
    expect(parseDemo('{"aldia":3}')).toEqual({ aldia: 3 });
    expect(parseDemo('roto')).toBeNull();
    expect(parseDemo(null)).toBeNull();
    const levels = [3, 7, 14];
    expect(stepValue(levels, 0, 1)).toBe(3);
    expect(stepValue(levels, 5, 1)).toBe(7);
    expect(stepValue(levels, 14, 1)).toBe(14);
    expect(stepValue(levels, 7, -1)).toBe(6);
    expect(stepValue(levels, 6, -1)).toBe(2);
    expect(stepValue(levels, 2, -1)).toBe(0);
  });
});
