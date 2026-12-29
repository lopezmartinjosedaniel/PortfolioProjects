import type { Occurrence } from '../forecast';
import { eligibleAmong, eligibleText, formatEligible, parseEligible } from '../eligible';
import { planWeek, type PlanInput, type PlanTask } from '../weekPlan';
import { eligibleHelp, shareChanges } from '@/ui/ShareEditor';

const people = [
  { id: 'ana', name: 'Ana' },
  { id: 'sam', name: 'Sam' },
  { id: 'leo', name: 'Leo' },
];
const all = people.map((p) => p.id);

describe('quién puede hacerla (0.101, SB6)', () => {
  it('null es todas; con todas marcadas se guarda null para que entren las nuevas', () => {
    expect(parseEligible(null)).toBeNull();
    expect(parseEligible('ana, sam,ana')).toEqual(['ana', 'sam']);
    expect(formatEligible(all, all)).toBeNull();
    expect(formatEligible(['sam', 'ana'], all)).toBe('ana,sam');
    expect(formatEligible(['otra'], all)).toBeNull();
  });

  it('solo entre quienes están en casa y pueden; si no está nadie, sin nadie', () => {
    expect(eligibleAmong(['ana', 'leo'], null)).toEqual(['ana', 'leo']);
    expect(eligibleAmong(['ana', 'leo'], 'ana,sam')).toEqual(['ana']);
    expect(eligibleAmong(['leo'], 'ana,sam')).toEqual([]);
  });

  it('textos de la ficha y del formulario', () => {
    expect(eligibleText(null, people, true)).toBeNull();
    expect(eligibleText('ana,sam', people, false)).toBe('Rota entre Ana y Sam.');
    expect(eligibleText('sam', people, false)).toBe('Solo la puede hacer Sam.');
    expect(eligibleText('ana,sam', people, true)).toBe(
      'Nadie de quien puede hacerla está en casa.',
    );
    expect(eligibleHelp(people)).toBe('Todas las personas (por defecto).');
    expect(eligibleHelp(people, ['ana', 'sam'])).toBe('Rota entre Ana y Sam.');
    expect(eligibleHelp(people, ['leo'])).toBe('Solo Leo: la tarea es suya.');
  });

  it('el formulario solo guarda la lista si cambia', () => {
    const base = { mode: 'rotating' as const, fixedMemberId: null, assignedMemberId: 'ana' };
    expect(shareChanges(base, base, all).eligible).toBeNull();
    expect(shareChanges(base, { ...base, eligible: ['ana', 'sam'] }, all).eligible).toEqual({
      value: 'ana,sam',
    });
    expect(
      shareChanges({ ...base, eligible: ['ana'] }, { ...base, eligible: all }, all).eligible,
    ).toEqual({ value: null });
  });

  it('el reparto de la semana solo propone a quien puede; si no está nadie, sin nadie', () => {
    const occ = (date: string): Occurrence => ({
      taskId: 'suelo',
      date,
      first: false,
      overdue: false,
      pinned: false,
      timeMinutes: null,
      estMinutes: 20,
      who: { kind: 'rotation' },
    });
    const task: PlanTask = {
      id: 'suelo',
      intensity: 3,
      frequencyDays: 1,
      mode: 'rotating',
      fixedMemberId: null,
      openToAll: false,
      eligibleMemberIds: 'ana,sam',
    };
    const input = (extra: Partial<PlanInput>): PlanInput => ({
      occurrences: ['2026-12-14', '2026-12-15', '2026-12-16'].map(occ),
      tasks: new Map([['suelo', task]]),
      memberIds: all,
      absences: [],
      loads: new Map([
        ['ana', 50],
        ['sam', 50],
        ['leo', 0],
      ]),
      lastDoneBy: new Map(),
      preferences: new Map(),
      overrides: [],
      ...extra,
    });
    const plan = planWeek(input({}));
    expect(plan.items.every((i) => i.memberId === 'ana' || i.memberId === 'sam')).toBe(true);
    const away = planWeek(
      input({
        absences: [
          { memberId: 'ana', startDate: '2026-12-01', endDate: '2026-12-31' },
          { memberId: 'sam', startDate: '2026-12-01', endDate: '2026-12-31' },
        ],
      }),
    );
    expect(away.items.map((i) => [i.memberId, i.source])).toEqual([
      [null, 'nobody'],
      [null, 'nobody'],
      [null, 'nobody'],
    ]);
  });
});
