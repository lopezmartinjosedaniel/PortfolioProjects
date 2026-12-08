import {
  activityBest,
  dayStates,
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
    expect(runs(states)).toEqual({ current: 4, best: 9, total: 13, perfectWeeks: 1 });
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
