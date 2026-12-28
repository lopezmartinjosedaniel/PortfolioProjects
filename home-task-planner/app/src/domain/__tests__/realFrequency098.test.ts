import { addDays } from '../dates';
import {
  niceFrequency,
  parseDismissed,
  realFrequencyChanges,
  realInterval,
  realLabel,
  realValue,
} from '../realFrequency';

const every = (start: string, gap: number, n: number) =>
  Array.from({ length: n }, (_, i) => addDays(start, i * gap));

const task = (over: Partial<Parameters<typeof realFrequencyChanges>[0][number]> = {}) => ({
  id: 't1',
  title: 'Aspirar',
  frequencyDays: 7,
  oneOff: false,
  recurrence: null,
  afterTaskId: null,
  season: null,
  paused: false,
  ...over,
});

describe('frecuencia real (0.98, FR)', () => {
  it('mediana de los últimos 6 huecos, con al menos 4 hechas', () => {
    expect(realInterval(every('2027-01-01', 12, 3))).toBeNull();
    expect(realInterval(every('2027-01-01', 12, 4))).toBe(12);
    // Un hueco raro (vacaciones) no manda.
    expect(realInterval([...every('2027-01-01', 10, 5), '2027-03-30'])).toBe(10);
    // Varias veces el mismo día cuentan una.
    expect(
      realInterval(['2027-01-01', '2027-01-01', '2027-01-08', '2027-01-15', '2027-01-22']),
    ).toBe(7);
  });

  it('propone un valor redondo si la diferencia es de un 30 % o más', () => {
    const done = new Map([['t1', every('2027-01-01', 13, 6)]]);
    expect(realFrequencyChanges([task()], done)).toEqual([
      { id: 't1', title: 'Aspirar', from: 7, to: 14, real: 13, doneCount: 6 },
    ]);
    const close = new Map([['t1', every('2027-01-01', 8, 6)]]);
    expect(realFrequencyChanges([task()], close)).toEqual([]);
    expect(niceFrequency(11)).toBe(10);
    expect(niceFrequency(26)).toBe(30);
  });

  it('deja fuera diarias, días concretos, encadenadas, puntuales, pausadas y de temporada', () => {
    const done = new Map([['t1', every('2027-01-01', 20, 6)]]);
    for (const over of [
      { frequencyDays: 1 },
      { recurrence: 'w:1' },
      { afterTaskId: 'x' },
      { oneOff: true },
      { paused: true },
      { season: '6,7,8' },
    ]) {
      expect(realFrequencyChanges([task(over)], done)).toEqual([]);
    }
  });

  it('«Dejarla así» espera 4 hechas más', () => {
    const six = new Map([['t1', every('2027-01-01', 14, 6)]]);
    expect(realFrequencyChanges([task()], six, { t1: 6 })).toEqual([]);
    const ten = new Map([['t1', every('2027-01-01', 14, 10)]]);
    expect(realFrequencyChanges([task()], ten, { t1: 6 })).toHaveLength(1);
    expect(parseDismissed('{"t1":6,"t2":"x","t3":-1}')).toEqual({ t1: 6 });
    expect(parseDismissed('roto')).toEqual({});
  });

  it('textos', () => {
    expect(realLabel(14)).toBe('Lo hacéis cada 2 semanas');
    expect(realLabel(7)).toBe('Lo hacéis cada semana');
    expect(realLabel(12)).toBe('Lo hacéis cada 12 días');
    // Valor de la fila «Frecuencia real» de la ficha (0.99.1).
    expect(realValue(3)).toBe('Cada 3 días');
    expect(realValue(14)).toBe('Cada 2 semanas');
    expect(realValue(1)).toBe('Cada día');
  });
});
