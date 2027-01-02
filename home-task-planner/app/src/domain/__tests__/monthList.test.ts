import {
  monthDayKey,
  monthDayOpen,
  monthDayOpenByDefault,
  openMonthDay,
  toggleMonthDay,
} from '../monthList';

const today = '2027-01-14';
const set = (v: string | null) => new Set((v ?? '').split(',').filter(Boolean));

describe('«Todo el mes» del Calendario', () => {
  it('abre por defecto de hoy a dentro de 6 días', () => {
    expect(monthDayOpenByDefault('2027-01-13', today)).toBe(false);
    expect(monthDayOpenByDefault('2027-01-14', today)).toBe(true);
    expect(monthDayOpenByDefault('2027-01-20', today)).toBe(true);
    expect(monthDayOpenByDefault('2027-01-21', today)).toBe(false);
  });

  it('guarda lo que se toca como excepción', () => {
    const v = toggleMonthDay(null, '2027-01-15', today);
    expect(monthDayOpen('2027-01-15', today, set(v))).toBe(false);
    const w = toggleMonthDay(v, '2027-01-28', today);
    expect(monthDayOpen('2027-01-28', today, set(w))).toBe(true);
    expect(toggleMonthDay(toggleMonthDay(w, '2027-01-15', today), '2027-01-28', today)).toBeNull();
  });

  it('abrir desde la cuadrícula no pliega un día que ya está abierto', () => {
    expect(openMonthDay(null, '2027-01-15', today)).toBeNull();
    const v = openMonthDay(null, '2027-01-30', today);
    expect(monthDayOpen('2027-01-30', today, set(v))).toBe(true);
  });

  it('respeta otras claves y olvida los días muy antiguos', () => {
    const v = toggleMonthDay(`done,${monthDayKey('2026-10-01')}`, '2027-01-02', today);
    expect(set(v)).toEqual(new Set(['done', monthDayKey('2027-01-02')]));
  });
});
