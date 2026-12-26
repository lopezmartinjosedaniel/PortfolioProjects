import {
  ALL_DAYS,
  atTime,
  daysLabel,
  formatTime,
  maskIncludes,
  toDayMinutes,
  toggleDay,
  weekdayIndex,
  WEEKDAYS_MASK,
  WEEKEND_MASK,
} from '../time';

describe('horas del día', () => {
  it('formatea minutos como HH:MM', () => {
    expect(formatTime(0)).toBe('00:00');
    expect(formatTime(545)).toBe('09:05');
    expect(formatTime(1439)).toBe('23:59');
  });

  it('valida horas y minutos', () => {
    expect(toDayMinutes(21, 30)).toBe(1290);
    expect(() => toDayMinutes(24, 0)).toThrow(RangeError);
    expect(() => toDayMinutes(10, 60)).toThrow(RangeError);
  });

  it('construye la fecha local a esa hora', () => {
    const d = atTime('2026-12-07', 21 * 60 + 15);
    expect([d.getFullYear(), d.getMonth(), d.getDate(), d.getHours(), d.getMinutes()]).toEqual([
      2026, 11, 7, 21, 15,
    ]);
  });
});

describe('días de la semana', () => {
  it('cuenta el lunes como 0 y el domingo como 6', () => {
    expect(weekdayIndex('2026-12-07')).toBe(0); // lunes
    expect(weekdayIndex('2026-12-13')).toBe(6); // domingo
  });

  it('comprueba si un día está en la máscara', () => {
    expect(maskIncludes(WEEKDAYS_MASK, '2026-12-11')).toBe(true); // viernes
    expect(maskIncludes(WEEKDAYS_MASK, '2026-12-12')).toBe(false); // sábado
    expect(maskIncludes(WEEKEND_MASK, '2026-12-13')).toBe(true);
  });

  it('activa y desactiva días', () => {
    expect(toggleDay(0, 2)).toBe(0b100);
    expect(toggleDay(ALL_DAYS, 6)).toBe(0b0111111);
  });

  it('describe la máscara', () => {
    expect(daysLabel(ALL_DAYS)).toBe('Todos los días');
    expect(daysLabel(WEEKDAYS_MASK)).toBe('Lun–Vie');
    expect(daysLabel(WEEKEND_MASK)).toBe('Fines de semana');
    expect(daysLabel(0b0010101)).toBe('Lun, Mié, Vie');
    expect(daysLabel(0)).toBe('Ningún día');
  });
});
