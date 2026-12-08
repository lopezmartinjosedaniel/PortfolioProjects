import {
  addMonths,
  formatMonth,
  formatWeek,
  monthGrid,
  shadeLevel,
  startOfWeek,
  weekDays,
} from '../calendar';

describe('calendario', () => {
  it('las semanas van de lunes a domingo', () => {
    // 2026-12-08 es martes.
    expect(startOfWeek('2026-12-08')).toBe('2026-12-07');
    expect(startOfWeek('2026-12-13')).toBe('2026-12-07');
    expect(weekDays('2026-12-08')).toEqual([
      '2026-12-07',
      '2026-12-08',
      '2026-12-09',
      '2026-12-10',
      '2026-12-11',
      '2026-12-12',
      '2026-12-13',
    ]);
  });

  it('la cuadrícula del mes deja huecos antes del 1 y después del último día', () => {
    const grid = monthGrid('2026-12');
    // El 1 de diciembre de 2026 es martes.
    expect(grid[0]).toEqual([
      null,
      '2026-12-01',
      '2026-12-02',
      '2026-12-03',
      '2026-12-04',
      '2026-12-05',
      '2026-12-06',
    ]);
    expect(grid.flat().filter(Boolean)).toHaveLength(31);
    expect(grid.every((w) => w.length === 7)).toBe(true);
  });

  it('navega entre meses y años', () => {
    expect(addMonths('2026-12', 1)).toBe('2027-01');
    expect(addMonths('2026-01', -1)).toBe('2025-12');
    expect(formatMonth('2026-12')).toBe('diciembre 2026');
  });

  it('nombra la semana', () => {
    expect(formatWeek('2026-12-08')).toBe('7–13 dic');
    expect(formatWeek('2026-12-30')).toBe('28 dic – 3 ene');
  });

  it('cinco tonos según los minutos', () => {
    expect([0, 10, 15, 16, 45, 90, 121].map(shadeLevel)).toEqual([0, 1, 1, 2, 3, 4, 5]);
  });
});
