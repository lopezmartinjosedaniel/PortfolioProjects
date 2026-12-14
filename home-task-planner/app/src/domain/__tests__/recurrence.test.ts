import {
  approxFrequency,
  formatRecurrence,
  matches,
  nextAfterDone,
  nextOnOrAfter,
  parseRecurrence,
  recurrenceDue,
  recurrenceLabel,
  type Recurrence,
} from '../recurrence';

// Diciembre de 2026: el 1 es martes y el 14, lunes.
const tueFri: Recurrence = { kind: 'weekdays', days: [1, 4] };
const firstSaturday: Recurrence = { kind: 'monthWeekday', nth: 1, weekday: 5 };
const lastFriday: Recurrence = { kind: 'monthWeekday', nth: -1, weekday: 4 };
const day31: Recurrence = { kind: 'monthDay', day: 31 };

describe('días concretos', () => {
  it('lee y escribe el texto guardado', () => {
    expect(parseRecurrence('w:4,1,1')).toEqual(tueFri);
    expect(formatRecurrence(tueFri)).toBe('w:1,4');
    expect(parseRecurrence('mw:1:5')).toEqual(firstSaturday);
    expect(parseRecurrence('mw:-1:4')).toEqual(lastFriday);
    expect(parseRecurrence('md:31')).toEqual(day31);
    for (const bad of [null, '', 'w:', 'w:9', 'mw:5:1', 'mw:1:7', 'md:0', 'md:32', 'x:1']) {
      expect(parseRecurrence(bad)).toBeNull();
    }
  });

  it('qué días tocan', () => {
    expect(matches(tueFri, '2026-12-15')).toBe(true); // martes
    expect(matches(tueFri, '2026-12-16')).toBe(false);
    expect(nextOnOrAfter(firstSaturday, '2026-12-01')).toBe('2026-12-05');
    expect(nextOnOrAfter(firstSaturday, '2026-12-06')).toBe('2027-01-02');
    expect(nextOnOrAfter(lastFriday, '2026-12-01')).toBe('2026-12-25');
    // El 31 en un mes de 28 días: su último día.
    expect(nextOnOrAfter(day31, '2027-02-01')).toBe('2027-02-28');
    expect(nextOnOrAfter(day31, '2026-12-01')).toBe('2026-12-31');
  });

  it('la siguiente vez tras hacerla: a tiempo, tarde o adelantada', () => {
    expect(nextAfterDone(tueFri, '2026-12-15')).toBe('2026-12-18'); // el martes → viernes
    expect(nextAfterDone(tueFri, '2026-12-16')).toBe('2026-12-18'); // miércoles: la del martes, tarde
    expect(nextAfterDone(tueFri, '2026-12-14')).toBe('2026-12-18'); // lunes: se adelantó la del martes
    expect(nextAfterDone(firstSaturday, '2026-12-04')).toBe('2027-01-02'); // un día antes
    expect(nextAfterDone(firstSaturday, '2026-12-15')).toBe('2027-01-02'); // diez días tarde
  });

  it('fecha en la que toca: nunca hecha, fijada, aplazada y vacaciones', () => {
    const base = { lastDone: null, pinnedDate: null, postponedUntil: null };
    expect(recurrenceDue(tueFri, base, '2026-12-14')).toBe('2026-12-15');
    expect(recurrenceDue(tueFri, { ...base, lastDone: '2026-12-15' }, '2026-12-01')).toBe(
      '2026-12-18',
    );
    expect(recurrenceDue(tueFri, { ...base, pinnedDate: '2026-12-20' }, '2026-12-14')).toBe(
      '2026-12-20',
    );
    expect(recurrenceDue(tueFri, { ...base, postponedUntil: '2026-12-16' }, '2026-12-14')).toBe(
      '2026-12-16',
    );
    const holidays = [{ memberId: null, startDate: '2026-12-15', endDate: '2026-12-20' }];
    expect(recurrenceDue(tueFri, base, '2026-12-14', holidays)).toBe('2026-12-22');
  });

  it('textos y frecuencia aproximada', () => {
    expect(recurrenceLabel(tueFri)).toBe('Los martes y viernes');
    expect(recurrenceLabel({ kind: 'weekdays', days: [0, 2, 4] })).toBe(
      'Los lunes, miércoles y viernes',
    );
    expect(recurrenceLabel({ kind: 'weekdays', days: [0, 1, 2, 3, 4] })).toBe('De lunes a viernes');
    expect(recurrenceLabel({ kind: 'weekdays', days: [5, 6] })).toBe('Los fines de semana');
    expect(recurrenceLabel({ kind: 'weekdays', days: [5] })).toBe('Los sábados');
    expect(recurrenceLabel(firstSaturday)).toBe('El primer sábado de cada mes');
    expect(recurrenceLabel(lastFriday)).toBe('El último viernes de cada mes');
    expect(recurrenceLabel(day31)).toBe('El día 31 de cada mes');
    expect(approxFrequency(tueFri)).toBe(4);
    expect(approxFrequency({ kind: 'weekdays', days: [0, 1, 2, 3, 4, 5, 6] })).toBe(1);
    expect(approxFrequency(firstSaturday)).toBe(30);
  });
});
