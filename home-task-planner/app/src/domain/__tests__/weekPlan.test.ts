import type { Occurrence } from '../forecast';
import { overrideFor, planImbalance, planWeek, type PlanInput, type PlanTask } from '../weekPlan';

const occ = (taskId: string, date: string, first: boolean, who?: string): Occurrence => ({
  taskId,
  date,
  first,
  overdue: false,
  pinned: false,
  timeMinutes: null,
  estMinutes: 20,
  who: who ? { kind: 'member', memberId: who } : { kind: 'rotation' },
});

const task = (id: string, extra: Partial<PlanTask> = {}): PlanTask => ({
  id,
  intensity: 1,
  frequencyDays: 1,
  mode: 'rotating',
  fixedMemberId: null,
  openToAll: false,
  ...extra,
});

function input(extra: Partial<PlanInput>): PlanInput {
  return {
    occurrences: [],
    tasks: new Map(),
    memberIds: ['ana', 'luis'],
    absences: [],
    loads: new Map([
      ['ana', 0],
      ['luis', 0],
    ]),
    lastDoneBy: new Map(),
    preferences: new Map(),
    overrides: [],
    ...extra,
  };
}

describe('reparto de la semana', () => {
  it('respeta lo que ya está asignado y alterna lo demás por carga', () => {
    const plan = planWeek(
      input({
        occurrences: [
          occ('fregar', '2026-12-13', true, 'ana'),
          occ('fregar', '2026-12-14', false),
          occ('fregar', '2026-12-15', false),
          occ('fregar', '2026-12-16', false),
        ],
        tasks: new Map([['fregar', task('fregar')]]),
      }),
    );
    expect(plan.items.map((i) => [i.memberId, i.source])).toEqual([
      ['ana', 'current'],
      ['luis', 'proposed'],
      ['ana', 'proposed'],
      ['luis', 'proposed'],
    ]);
    expect(plan.minutes.get('ana')).toBe(40);
    expect(plan.minutes.get('luis')).toBe(40);
    expect(planImbalance(plan.minutes, ['ana', 'luis'])).toBe(0);
  });

  it('quien lleva más carga recibe menos', () => {
    const plan = planWeek(
      input({
        occurrences: [occ('a', '2026-12-14', false), occ('b', '2026-12-14', false)],
        tasks: new Map([
          ['a', task('a')],
          ['b', task('b')],
        ]),
        loads: new Map([
          ['ana', 300],
          ['luis', 0],
        ]),
      }),
    );
    expect(plan.items.every((i) => i.memberId === 'luis')).toBe(true);
  });

  it('los cambios a mano mandan y cuentan en la carga', () => {
    const plan = planWeek(
      input({
        occurrences: [occ('a', '2026-12-14', false), occ('b', '2026-12-14', false)],
        tasks: new Map([
          ['a', task('a')],
          ['b', task('b')],
        ]),
        overrides: [{ taskId: 'a', onDate: '2026-12-14', memberId: 'luis' }],
      }),
    );
    expect(plan.items.find((i) => i.taskId === 'a')).toMatchObject({
      memberId: 'luis',
      source: 'manual',
    });
    // Luis ya tiene una: la otra va a Ana.
    expect(plan.items.find((i) => i.taskId === 'b')?.memberId).toBe('ana');
  });

  it('fijas, conjuntas, pendientes del hogar y ausencias', () => {
    const plan = planWeek(
      input({
        occurrences: [
          occ('fija', '2026-12-14', false),
          occ('juntos', '2026-12-14', false),
          occ('hogar', '2026-12-13', true),
          occ('rota', '2026-12-15', false),
        ],
        tasks: new Map([
          ['fija', task('fija', { mode: 'fixed', fixedMemberId: 'luis' })],
          ['juntos', task('juntos', { mode: 'joint' })],
          ['hogar', task('hogar', { openToAll: true })],
          ['rota', task('rota')],
        ]),
        absences: [{ memberId: 'ana', startDate: '2026-12-15', endDate: '2026-12-20' }],
      }),
    );
    const by = (id: string) => plan.items.find((i) => i.taskId === id)!;
    expect(by('fija')).toMatchObject({ memberId: 'luis', source: 'fixed' });
    expect(by('juntos')).toMatchObject({ memberId: null, source: 'joint', editable: false });
    expect(by('hogar')).toMatchObject({ memberId: null, source: 'open', editable: true });
    // Ana está fuera ese día.
    expect(by('rota').memberId).toBe('luis');
    expect(plan.minutes.get('ana')).toBe(20);
    expect(plan.unassigned).toBe(20);
  });

  it('un cambio a mano sigue valiendo si la tarea se movió unos días', () => {
    const list = [{ onDate: '2026-12-14' }, { onDate: '2026-12-21' }];
    expect(overrideFor(list, '2026-12-16', 7)?.onDate).toBe('2026-12-14');
    expect(overrideFor(list, '2026-12-18', 7)?.onDate).toBe('2026-12-21');
    expect(overrideFor([{ onDate: '2026-12-14' }], '2026-12-18', 7)).toBeNull();
    expect(overrideFor(list, '2026-12-15', 1)).toBeNull();
    expect(overrideFor(list, '2026-12-14', 1)?.onDate).toBe('2026-12-14');
  });
});
