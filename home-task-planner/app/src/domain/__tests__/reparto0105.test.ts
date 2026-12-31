import { rebalanceWeek, type RebalanceTask } from '../rebalance';
import { loadShare, memberLoads } from '../rotation';
import { planWeek, type PlanTask } from '../weekPlan';

/** Frecuencia y cadenas en el reparto (0.105, RF1–RF3). */
const TODAY = '2026-12-16';

describe('RF1 · el esfuerzo de lo poco frecuente se reparte en su frecuencia', () => {
  it('una tarea de cada 60 días cuenta 14/60 dentro de la ventana', () => {
    expect(loadShare({ doneOn: TODAY, frequencyDays: 60 }, '2026-12-03', TODAY, 14)).toBeCloseTo(
      1 / 60,
    );
    expect(
      loadShare({ doneOn: '2026-11-01', frequencyDays: 60 }, '2026-12-03', TODAY, 14),
    ).toBeCloseTo(14 / 60);
    // Pasada su frecuencia, ya no cuenta.
    expect(loadShare({ doneOn: '2026-09-01', frequencyDays: 60 }, '2026-12-03', TODAY, 14)).toBe(0);
  });

  it('las frecuentes cuentan enteras dentro de la ventana y nada fuera', () => {
    expect(loadShare({ doneOn: TODAY, frequencyDays: 7 }, '2026-12-03', TODAY, 14)).toBe(1);
    expect(loadShare({ doneOn: '2026-12-01', frequencyDays: 7 }, '2026-12-03', TODAY, 14)).toBe(0);
    expect(loadShare({ doneOn: TODAY }, '2026-12-03', TODAY, 14)).toBe(1);
  });

  it('la limpieza a fondo de hace 20 días sigue pesando para quien la hizo', () => {
    const loads = memberLoads(
      [
        { id: 'ana', joinedOn: '2026-01-01' },
        { id: 'sam', joinedOn: '2026-01-01' },
      ],
      [{ doneOn: '2026-11-26', minutes: 120, intensity: 1, memberIds: ['ana'], frequencyDays: 60 }],
      TODAY,
    );
    expect(loads.get('ana')).toBeCloseTo(28);
    expect(loads.get('sam')).toBe(0);
  });
});

describe('RF3 · el reparto de la semana junta las encadenadas', () => {
  const task = (id: string, extra: Partial<PlanTask> = {}): PlanTask => ({
    id,
    intensity: 1,
    frequencyDays: 7,
    mode: 'rotating',
    fixedMemberId: null,
    openToAll: false,
    ...extra,
  });
  const occ = (taskId: string, date: string) => ({
    taskId,
    date,
    first: false,
    overdue: false,
    pinned: false,
    timeMinutes: null,
    estMinutes: 20,
    who: { kind: 'rotation' as const },
  });

  it('en un empate, tender va a quien pone la lavadora aunque sea otro día', () => {
    const plan = planWeek({
      occurrences: [occ('lavadora', '2026-12-17'), occ('tender', '2026-12-18')],
      tasks: new Map([
        ['lavadora', task('lavadora')],
        ['tender', task('tender', { afterTaskId: 'lavadora' })],
      ]),
      memberIds: ['ana', 'sam'],
      absences: [],
      loads: new Map([
        ['ana', 100],
        ['sam', 95],
      ]),
      lastDoneBy: new Map(),
      preferences: new Map(),
      overrides: [],
    });
    const who = new Map(plan.items.map((i) => [i.taskId, i.memberId]));
    expect(who.get('lavadora')).toBe('sam');
    expect(who.get('tender')).toBe('sam');
  });

  it('sin empate, manda la carga aunque la anterior sea de otra persona', () => {
    const plan = planWeek({
      occurrences: [occ('lavadora', '2026-12-17'), occ('tender', '2026-12-18')],
      tasks: new Map([
        ['lavadora', task('lavadora', { mode: 'fixed', fixedMemberId: 'sam' })],
        ['tender', task('tender', { afterTaskId: 'lavadora' })],
      ]),
      memberIds: ['ana', 'sam'],
      absences: [],
      loads: new Map([
        ['ana', 0],
        ['sam', 100],
      ]),
      lastDoneBy: new Map(),
      preferences: new Map(),
      overrides: [],
    });
    expect(new Map(plan.items.map((i) => [i.taskId, i.memberId])).get('tender')).toBe('ana');
  });
});

describe('RF2 · recalcular junta las encadenadas de días distintos', () => {
  const t = (id: string, over: Partial<RebalanceTask> = {}): RebalanceTask => ({
    id,
    title: id,
    due: TODAY,
    estMinutes: 20,
    intensity: 1,
    memberId: 'd',
    movable: true,
    ...over,
  });
  it('tender (mañana) va con quien pone la lavadora (hoy)', () => {
    const r = rebalanceWeek({
      tasks: [
        t('lavadora', { memberId: 'd', movable: false }),
        t('fregona', { memberId: 'm', movable: false }),
        t('tender', { memberId: 'm', due: '2026-12-17', afterTaskId: 'lavadora' }),
      ],
      memberIds: ['d', 'm'],
      absences: [],
      today: TODAY,
      done: new Map(),
      lastDoneBy: new Map(),
      preferences: new Map(),
    });
    expect(r.changes.map((c) => [c.taskId, c.to, c.with?.kind])).toEqual([
      ['tender', 'd', 'chain'],
    ]);
  });
});

describe('DL3 · el orden lógico junta las tareas del mismo día', () => {
  const task = (id: string, extra: Partial<PlanTask> = {}): PlanTask => ({
    id,
    intensity: 1,
    frequencyDays: 7,
    mode: 'rotating',
    fixedMemberId: null,
    openToAll: false,
    ...extra,
  });
  const occ = (taskId: string, date: string) => ({
    taskId,
    date,
    first: false,
    overdue: false,
    pinned: false,
    timeMinutes: null,
    estMinutes: 20,
    who: { kind: 'rotation' as const },
  });
  const plan = (mopDate: string) =>
    planWeek({
      occurrences: [occ('aspirar', '2026-12-17'), occ('fregar', mopDate)],
      tasks: new Map([
        ['aspirar', task('aspirar', { orderWith: ['fregar'] })],
        ['fregar', task('fregar', { orderWith: ['aspirar'] })],
      ]),
      memberIds: ['ana', 'sam'],
      absences: [],
      loads: new Map([
        ['ana', 100],
        ['sam', 95],
      ]),
      lastDoneBy: new Map(),
      preferences: new Map(),
      overrides: [],
    });
  const who = (p: ReturnType<typeof plan>) => new Map(p.items.map((i) => [i.taskId, i.memberId]));

  it('en el reparto de la semana, el mismo día van a la misma persona', () => {
    expect(who(plan('2026-12-17')).get('fregar')).toBe('sam');
  });

  it('otro día, el orden lógico no cuenta (no es una cadena)', () => {
    // Sam ya lleva aspirar (+20): Ana va por debajo y friega.
    expect(who(plan('2026-12-19')).get('fregar')).toBe('ana');
  });

  it('al recalcular, solo el mismo día', () => {
    const t = (id: string, over: Partial<RebalanceTask> = {}): RebalanceTask => ({
      id,
      title: id,
      due: TODAY,
      estMinutes: 20,
      intensity: 1,
      memberId: 'm',
      movable: true,
      ...over,
    });
    const input = (mopDue: string) => ({
      tasks: [
        t('aspirar', { memberId: 'd', movable: false, orderWith: ['fregar'] }),
        t('fregona', { memberId: 'm', movable: false }),
        t('fregar', { due: mopDue, orderWith: ['aspirar'] }),
      ],
      memberIds: ['d', 'm'],
      absences: [],
      today: TODAY,
      done: new Map(),
      lastDoneBy: new Map(),
      preferences: new Map(),
    });
    expect(rebalanceWeek(input(TODAY)).changes.map((c) => [c.taskId, c.to])).toEqual([
      ['fregar', 'd'],
    ]);
    expect(rebalanceWeek(input('2026-12-18')).changes).toEqual([]);
  });
});
