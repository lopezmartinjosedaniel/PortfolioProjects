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

describe('logística del reparto (0.45)', () => {
  it('entre empatados, la tarea va con quien ya tiene algo en la misma habitación', () => {
    const r = rebalanceWeek(
      input(
        [
          t('ducha', { memberId: 'm', movable: false, roomId: 'baño', estMinutes: 20 }),
          t('cocina', { memberId: 'm', movable: false, roomId: 'cocina', estMinutes: 30 }),
          t('espejo', { memberId: 'd', roomId: 'baño', estMinutes: 10 }),
        ],
        { d: 55, m: 0 },
      ),
    );
    // María lleva 50 de lo fijo y Dani 55 hechos: empatados. El espejo va al baño con María
    // (con él, María se queda en una hora ese día: no es un día cargado, 0.86).
    expect(r.changes).toEqual([
      {
        taskId: 'espejo',
        title: 'espejo',
        from: 'd',
        to: 'm',
        with: { kind: 'room', title: 'ducha' },
        reason: 'room',
      },
    ]);
  });

  it('lo encadenado pesa más que la habitación', () => {
    const r = rebalanceWeek(
      input([
        t('lavadora', { memberId: 'd', movable: false, roomId: 'galeria' }),
        t('fregona', { memberId: 'm', movable: false, roomId: 'cocina' }),
        t('tender', { memberId: 'm', roomId: 'cocina', afterTaskId: 'lavadora' }),
      ]),
    );
    expect(r.changes.map((c) => [c.taskId, c.to, c.with?.kind])).toEqual([
      ['tender', 'd', 'chain'],
    ]);
  });

  it('no rompe el equilibrio: con mucha diferencia de carga gana quien menos lleva', () => {
    const r = rebalanceWeek(
      input(
        [
          t('ducha', { memberId: 'm', movable: false, roomId: 'baño' }),
          t('espejo', { memberId: 'm', roomId: 'baño' }),
        ],
        { d: 0, m: 120 },
      ),
    );
    expect(r.changes.map((c) => [c.taskId, c.to, c.with])).toEqual([['espejo', 'd', undefined]]);
  });

  it('solo junta en el mismo día', () => {
    const r = rebalanceWeek(
      input(
        [
          t('ducha', { memberId: 'm', movable: false, roomId: 'baño', due: '2026-12-18' }),
          t('espejo', { memberId: 'd', roomId: 'baño' }),
        ],
        { d: 20, m: 0 },
      ),
    );
    expect(r.changes).toEqual([]);
  });
});
