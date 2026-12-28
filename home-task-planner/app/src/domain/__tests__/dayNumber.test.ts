import { addDays, diffDays, parseISODate, toISODate } from '../dates';
import { weekdayIndex } from '../time';

/** Las cuentas de antes, con Date en hora local, para comparar. */
const oldAdd = (value: string, days: number) => {
  const date = parseISODate(value);
  date.setDate(date.getDate() + days);
  return toISODate(date);
};
const oldDiff = (from: string, to: string) =>
  Math.round((parseISODate(to).getTime() - parseISODate(from).getTime()) / 86_400_000);
const oldWeekday = (day: string) => (parseISODate(day).getDay() + 6) % 7;

describe('fechas por número de día (D8)', () => {
  it('dan lo mismo que con Date en todos los días de 1999 a 2041', () => {
    let day = '1999-01-01';
    for (let i = 0; i < 15400; i++) {
      for (const n of [-400, -35, -7, -1, 0, 1, 6, 30, 365]) {
        expect(addDays(day, n)).toBe(oldAdd(day, n));
      }
      expect(weekdayIndex(day)).toBe(oldWeekday(day));
      expect(diffDays('2026-03-29', day)).toBe(oldDiff('2026-03-29', day));
      day = oldAdd(day, 1);
    }
  });

  it('cruzan los cambios de hora y los años bisiestos', () => {
    expect(addDays('2026-03-28', 1)).toBe('2026-03-29');
    expect(addDays('2026-10-24', 2)).toBe('2026-10-26');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(diffDays('2026-03-28', '2026-03-30')).toBe(2);
    expect(weekdayIndex('2026-12-21')).toBe(0);
  });
});
