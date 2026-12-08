import {
  activeDaysBetween,
  afterVacation,
  awayDays,
  frozenDue,
  isAway,
  onVacation,
  vacationDaysBetween,
  type Absence,
} from '../absences';
import { memberLoads, pickAssignee } from '../rotation';
import { dueDate, urgencyOn } from '../schedule';

const VACATION: Absence = { memberId: null, startDate: '2026-12-20', endDate: '2026-12-27' };
const LUIS_AWAY: Absence = { memberId: 'luis', startDate: '2026-12-10', endDate: '2026-12-12' };

describe('vacaciones y ausencias', () => {
  it('sabe quién está fuera cada día', () => {
    expect(onVacation([VACATION], '2026-12-20')).toBe(VACATION);
    expect(onVacation([VACATION, LUIS_AWAY], '2026-12-11')).toBeNull();
    expect(isAway([LUIS_AWAY], 'luis', '2026-12-11')).toBe(true);
    expect(isAway([LUIS_AWAY], 'ana', '2026-12-11')).toBe(false);
    expect(isAway([VACATION], 'ana', '2026-12-21')).toBe(true);
    expect(awayDays([LUIS_AWAY], 'luis', '2026-12-01', '2026-12-14')).toBe(3);
  });

  it('las vacaciones congelan la urgencia y mueven la próxima fecha', () => {
    expect(vacationDaysBetween([VACATION], '2026-12-18', '2026-12-29')).toBe(8);
    // Hecha el 18, cada 3 días: 19 (1), vacaciones, 28 (2), 29 (3).
    expect(frozenDue([VACATION], '2026-12-18', 3)).toBe('2026-12-29');
    expect(
      dueDate(
        { frequencyDays: 3, lastDone: '2026-12-18', pinnedDate: null, postponedUntil: null },
        '2026-12-01',
        [VACATION],
      ),
    ).toBe('2026-12-29');
    // Sin vacaciones, como siempre.
    expect(frozenDue([], '2026-12-18', 3)).toBe('2026-12-21');
    // Durante las vacaciones la urgencia no sube.
    expect(urgencyOn('2026-12-18', 2, '2026-12-25', [VACATION])).toBe(0.5);
    expect(activeDaysBetween([VACATION], '2026-12-19', '2026-12-28')).toBe(1);
  });

  it('lo que tocaría en vacaciones pasa al día siguiente a la vuelta', () => {
    expect(afterVacation([VACATION], '2026-12-22')).toBe('2026-12-28');
    expect(afterVacation([VACATION], '2026-12-19')).toBe('2026-12-19');
    expect(
      dueDate(
        { frequencyDays: 7, lastDone: null, pinnedDate: null, postponedUntil: null },
        '2026-12-21',
        [VACATION],
      ),
    ).toBe('2026-12-28');
  });

  it('la carga se normaliza por los días presentes', () => {
    const records = [
      { doneOn: '2026-12-13', minutes: 70, intensity: 1 as const, memberIds: ['luis'] },
    ];
    const loads = memberLoads(
      [{ id: 'luis', joinedOn: '2026-11-01', awayDays: 7 }],
      records,
      '2026-12-14',
    );
    // 70 min en 7 días presentes → 140 en 14.
    expect(loads.get('luis')).toBeCloseTo(140);
  });

  it('en un empate, primero quien marcó «me gusta» y al final «prefiero evitar»', () => {
    const loads = new Map([
      ['ana', 100],
      ['luis', 105],
    ]);
    expect(pickAssignee(['ana', 'luis'], loads, new Map(), new Map([['luis', 'like']]))).toBe(
      'luis',
    );
    expect(pickAssignee(['ana', 'luis'], loads, new Map(), new Map([['ana', 'avoid']]))).toBe(
      'luis',
    );
    // Fuera del empate manda la carga.
    expect(
      pickAssignee(
        ['ana', 'luis'],
        new Map([
          ['ana', 10],
          ['luis', 100],
        ]),
        new Map(),
        new Map([['luis', 'like']]),
      ),
    ).toBe('ana');
  });
});
