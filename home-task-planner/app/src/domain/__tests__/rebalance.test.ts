import { rebalanceWeek, type RebalanceTask } from '../rebalance';

const TODAY = '2026-12-16';
const t = (id: string, over: Partial<RebalanceTask> = {}): RebalanceTask => ({
  id,
  title: id,
  due: TODAY,
  estMinutes: 20,
  intensity: 1,
  memberId: 'd',
  movable: true,
  ...over,
});
const input = (tasks: RebalanceTask[], done: Record<string, number> = {}) => ({
  tasks,
  memberIds: ['d', 'm'],
  absences: [],
  today: TODAY,
  done: new Map(Object.entries(done).map(([id, minutes]) => [id, { minutes, load: minutes }])),
  lastDoneBy: new Map(),
  preferences: new Map(),
});

describe('recalcular reparto (0.39)', () => {
  it('quien más ha hecho esta semana recibe menos de lo pendiente', () => {
    const r = rebalanceWeek(
      input([t('a'), t('b'), t('c', { memberId: 'm' }), t('e', { memberId: 'm' })], {
        d: 0,
        m: 60,
      }),
    );
    // Dani no ha hecho nada: recibe lo pendiente hasta alcanzar a María; la última, con
    // los dos a la par, se queda con quien la tenía.
    expect(r.after.get('d')).toBe(60);
    expect(r.after.get('m')).toBe(80);
    expect(r.changes.map((c) => [c.taskId, c.from, c.to])).toEqual([['c', 'm', 'd']]);
    expect(r.before.get('m')).toBe(100);
  });

  it('sin diferencias no cambia nada, ni por un empate', () => {
    const r = rebalanceWeek(input([t('a'), t('b', { memberId: 'm' })], { d: 30, m: 30 }));
    expect(r.changes).toEqual([]);
    // Ya repartido a la par: se queda como está aunque el orden diera otra cosa.
    const same = rebalanceWeek(input([t('a', { memberId: 'm' }), t('b')], { d: 30, m: 30 }));
    expect(same.changes).toEqual([]);
  });

  it('no mueve lo fijo ni lo pedido, pero cuenta su carga', () => {
    const r = rebalanceWeek(
      input([
        t('fija', { memberId: 'd', movable: false, estMinutes: 60 }),
        t('a', { memberId: 'd' }),
      ]),
    );
    expect(r.changes.map((c) => [c.taskId, c.to])).toEqual([['a', 'm']]);
    expect(r.after.get('d')).toBe(60);
  });

  it('no da tareas a quien está fuera ese día', () => {
    const r = rebalanceWeek({
      ...input([t('a', { due: '2026-12-18' })], { d: 100, m: 0 }),
      absences: [{ memberId: 'm', startDate: '2026-12-17', endDate: '2026-12-20' }] as never,
    });
    expect(r.changes).toEqual([]);
  });
});
