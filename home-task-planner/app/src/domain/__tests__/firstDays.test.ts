import { firstDayOffsets, FIRST_DAYS_WINDOW } from '../firstDays';

const task = (id: string, frequencyDays: number, minutes = 10) => ({ id, frequencyDays, minutes });

describe('firstDayOffsets', () => {
  it('las diarias tocan hoy', () => {
    const out = firstDayOffsets([task('a', 1), task('b', 1, 30)]);
    expect(out.get('a')).toBe(0);
    expect(out.get('b')).toBe(0);
  });

  it('cada tarea cae dentro de su primer ciclo, como mucho en 4 semanas', () => {
    const list = [task('s', 7), task('q', 14), task('m', 30), task('y', 365), task('d2', 2)];
    const out = firstDayOffsets(list);
    for (const t of list) {
      expect(out.get(t.id)!).toBeGreaterThanOrEqual(0);
      expect(out.get(t.id)!).toBeLessThan(Math.min(t.frequencyDays, FIRST_DAYS_WINDOW));
    }
  });

  it('reparte los minutos: siete semanales iguales, una por día', () => {
    const list = Array.from({ length: 7 }, (_, i) => task(`w${i}`, 7, 20));
    const days = [...firstDayOffsets(list).values()].sort();
    expect(days).toEqual([0, 1, 2, 3, 4, 5, 6]);
  });

  it('el primer día pide mucho menos que todo junto', () => {
    const list = [
      ...Array.from({ length: 4 }, (_, i) => task(`d${i}`, 1, 10)),
      ...Array.from({ length: 10 }, (_, i) => task(`w${i}`, 7, 25)),
      ...Array.from({ length: 3 }, (_, i) => task(`m${i}`, 30, 40)),
    ];
    const out = firstDayOffsets(list);
    const first = list.filter((t) => out.get(t.id) === 0).reduce((s, t) => s + t.minutes, 0);
    const all = list.reduce((s, t) => s + t.minutes, 0);
    expect(first).toBeLessThan(all / 3);
  });

  it('es estable: mismo plan, mismas fechas', () => {
    const list = [task('a', 7, 15), task('b', 7, 15), task('c', 3, 5)];
    expect([...firstDayOffsets(list)]).toEqual([...firstDayOffsets([...list].reverse())]);
  });
});
