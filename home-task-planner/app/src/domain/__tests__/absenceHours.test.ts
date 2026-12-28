import {
  afterAway,
  afterVacation,
  awayMinutesOn,
  awaySpan,
  covers,
  isAway,
  isAwayFor,
  taskWindow,
  type Absence,
} from '../absences';
import { capForDay } from '../dayCap';
import { forecastTasks, type ForecastTask } from '../forecast';
import { planReminders } from '../reminders';

const trip: Absence = {
  memberId: 'ana',
  startDate: '2027-01-08',
  endDate: '2027-01-10',
  startTime: 16 * 60,
  endTime: 20 * 60,
};
const morning: Absence = {
  memberId: 'ana',
  startDate: '2027-01-12',
  endDate: '2027-01-12',
  startTime: 9 * 60,
  endTime: 14 * 60,
};

describe('ausencias por horas (0.96, AH)', () => {
  it('el día de salida y el de vuelta son tramos; los de en medio, enteros', () => {
    expect(awaySpan(trip, '2027-01-08')).toEqual([960, 1440]);
    expect(awaySpan(trip, '2027-01-09')).toEqual([0, 1440]);
    expect(awaySpan(trip, '2027-01-10')).toEqual([0, 1200]);
    expect(covers(trip, '2027-01-08')).toBe(false);
    expect(covers(trip, '2027-01-09')).toBe(true);
    expect(isAway([trip], 'ana', '2027-01-10')).toBe(false);
    // Sin horas, como siempre: días enteros.
    expect(
      covers({ memberId: null, startDate: '2027-01-08', endDate: '2027-01-08' }, '2027-01-08'),
    ).toBe(true);
  });

  it('una tarea con hora o momento dentro del tramo es de otra persona; sin hora, no', () => {
    const day = '2027-01-12';
    expect(isAwayFor([morning], 'ana', day, taskWindow({ dayPart: 'morning' }))).toBe(true);
    expect(isAwayFor([morning], 'ana', day, taskWindow({ dayPart: 'afternoon' }))).toBe(false);
    expect(
      isAwayFor([morning], 'ana', day, taskWindow({ pinnedMinutes: 10 * 60, estMinutes: 20 })),
    ).toBe(true);
    expect(
      isAwayFor([morning], 'ana', day, taskWindow({ pinnedMinutes: 15 * 60, estMinutes: 20 })),
    ).toBe(false);
    expect(isAwayFor([morning], 'ana', day, null)).toBe(false);
    expect(isAwayFor([morning], 'luis', day, taskWindow({ dayPart: 'morning' }))).toBe(false);
  });

  it('la previsión pasa a quien está la tarea de la mañana', () => {
    const task: ForecastTask = {
      id: 't1',
      due: '2027-01-12',
      frequencyDays: 7,
      estMinutes: 20,
      mode: 'fixed',
      fixedMemberId: 'ana',
      assignedMemberId: 'ana',
      pinnedDate: null,
      pinnedMinutes: null,
      dayPart: 'morning',
    };
    const opts = { absences: [morning], memberIds: ['ana', 'luis'] };
    const [o] = forecastTasks([task], '2027-01-12', '2027-01-12', '2027-01-12', opts);
    expect(o.who).toEqual({ kind: 'member', memberId: 'luis' });
    const [p] = forecastTasks(
      [{ ...task, dayPart: 'night' }],
      '2027-01-12',
      '2027-01-12',
      '2027-01-12',
      opts,
    );
    expect(p.who).toEqual({ kind: 'member', memberId: 'ana' });
  });

  it('los avisos esperan a que vuelva; si no vuelve ese día, no avisa', () => {
    expect(afterAway([morning], 'ana', '2027-01-12', 10 * 60)).toBe(14 * 60);
    expect(afterAway([morning], 'ana', '2027-01-12', 8 * 60)).toBe(8 * 60);
    expect(afterAway([trip], 'ana', '2027-01-08', 18 * 60)).toBeNull();
    const plan = planReminders({
      today: '2027-01-12',
      now: new Date(2027, 0, 12, 7, 0),
      tasks: [
        { id: 't1', title: 'Barrer', roomName: 'Salón', due: '2027-01-12', timeMinutes: 10 * 60 },
      ],
      routines: [],
      defaultMinutes: null,
      days: 1,
      memberId: 'ana',
      absences: [morning],
    });
    expect(plan.map((r) => [r.at.getHours(), r.at.getMinutes()])).toEqual([[14, 0]]);
  });

  it('el tope del día baja con las horas fuera', () => {
    expect(awayMinutesOn([morning], 'ana', '2027-01-12')).toBe(5 * 60);
    expect(capForDay(120, 5 * 60)).toBe(77);
    expect(capForDay(120, 0)).toBe(120);
    expect(capForDay(120, 20 * 60)).toBe(0);
  });

  it('las vacaciones del hogar que acaban a una hora: ese día ya cuenta', () => {
    const v: Absence = { ...trip, memberId: null };
    expect(afterVacation([v], '2027-01-09')).toBe('2027-01-10');
  });
});

describe('cómo se escribe una ausencia (0.96)', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { absenceLabel } = require('../absenceLabel') as typeof import('../absenceLabel');
  it('con y sin horas', () => {
    expect(absenceLabel(morning)).toMatch(/, de 09:00 a 14:00$/);
    expect(absenceLabel(trip)).toMatch(/\(desde las 16:00\) – .*\(vuelve a las 20:00\)$/);
    expect(
      absenceLabel({ memberId: null, startDate: '2027-01-08', endDate: '2027-01-08' }),
    ).not.toMatch(/:/);
  });
});
