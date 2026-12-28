import { overdueText, pastDay } from '../calm';
import { extraByMember, extraProblem, guessExtraKind, titlesLine } from '../extraWork';
import {
  isAgreed,
  roundedPercents,
  serializeShares,
  sharePercents,
  sharesLabel,
  shareWeights,
  stepShare,
  weighLoads,
} from '../loadShares';
import { rebalanceWeek, type RebalanceTask } from '../rebalance';
import { planImbalance } from '../weekPlan';

describe('cómo repartimos (0.99, QE3)', () => {
  const ids = ['a', 'b'];
  it('sin acuerdo, a partes iguales y peso 1', () => {
    expect([...sharePercents(ids, null).values()]).toEqual([50, 50]);
    expect([...shareWeights(ids, null).values()]).toEqual([1, 1]);
    expect(isAgreed(ids, null)).toBe(false);
    expect(sharesLabel(ids, null)).toBe('A partes iguales');
  });

  it('con 40/60, pesos 0,8 y 1,2 y la carga se compara dividida', () => {
    const shares = { a: 40, b: 60 };
    const w = shareWeights(ids, shares);
    expect(w.get('a')).toBeCloseTo(0.8);
    expect(w.get('b')).toBeCloseTo(1.2);
    expect(sharesLabel(ids, shares)).toBe('40 / 60');
    const loads = weighLoads(
      new Map([
        ['a', 80],
        ['b', 120],
      ]),
      w,
    );
    expect(loads.get('a')).toBeCloseTo(loads.get('b')!);
  });

  it('quien entra después cuenta como la media de los demás', () => {
    const pct = sharePercents(['a', 'b', 'c'], { a: 40, b: 60 });
    expect(pct.get('c')).toBeCloseTo(100 / 3);
    expect([...pct.values()].reduce((s, v) => s + v, 0)).toBeCloseTo(100);
  });

  it('se cambia de 10 en 10, sin salir de 10–90 y sumando 100', () => {
    const start = roundedPercents(ids, null);
    const up = stepShare(ids, start, 'a', 1)!;
    expect([up.get('a'), up.get('b')]).toEqual([60, 40]);
    let cur = up;
    for (let i = 0; i < 3; i++) cur = stepShare(ids, cur, 'a', 1)!;
    expect(cur.get('a')).toBe(90);
    expect(stepShare(ids, cur, 'a', 1)).toBeNull();
    expect(serializeShares(ids, start)).toBeNull();
    expect(JSON.parse(serializeShares(ids, up)!)).toEqual({ a: 60, b: 40 });
    const three = stepShare(
      ['a', 'b', 'c'],
      new Map([
        ['a', 30],
        ['b', 30],
        ['c', 40],
      ]),
      'a',
      1,
    )!;
    expect([three.get('a'), three.get('b'), three.get('c')]).toEqual([40, 30, 30]);
  });

  it('el reparto de la semana busca la proporción acordada', () => {
    const t = (id: string): RebalanceTask => ({
      id,
      title: id,
      due: '2027-03-03',
      estMinutes: 20,
      intensity: 1,
      memberId: 'a',
      movable: true,
    });
    const r = rebalanceWeek({
      tasks: ['1', '2', '3', '4', '5'].map(t),
      memberIds: ids,
      absences: [],
      today: '2027-03-03',
      done: new Map(),
      lastDoneBy: new Map(),
      preferences: new Map(),
      weights: shareWeights(ids, { a: 40, b: 60 }),
    });
    expect(r.after.get('a')).toBe(40);
    expect(r.after.get('b')).toBe(60);
  });

  it('lo justo es la proporción acordada', () => {
    const minutes = new Map([
      ['a', 40],
      ['b', 60],
    ]);
    expect(planImbalance(minutes, ids)).toBeGreaterThan(0);
    expect(planImbalance(minutes, ids, shareWeights(ids, { a: 40, b: 60 }))).toBe(0);
  });
});

describe('lo que no se ve (0.99, QE1)', () => {
  it('adivina el tipo por el título', () => {
    expect(guessExtraKind('Pedir cita del pediatra')).toBe('gestiones');
    expect(guessExtraKind('Pensar el menú de la semana')).toBe('planificar');
    expect(guessExtraKind('Pedir presupuesto de la caldera')).toBe('arreglos');
    expect(guessExtraKind('Algo raro')).toBe('otro');
  });

  it('comprueba lo que se apunta', () => {
    expect(extraProblem({ title: ' ', minutes: 15, kind: null })).toMatch(/Escribe/);
    expect(extraProblem({ title: 'x'.repeat(81), minutes: 15, kind: null })).toMatch(/80/);
    expect(extraProblem({ title: 'Llamar', minutes: 0, kind: null })).toMatch(/tiempo/);
    expect(extraProblem({ title: 'Llamar', minutes: 15, kind: 'hack' })).toMatch(/Tipo/);
    expect(extraProblem({ title: 'Llamar', minutes: 15, kind: 'gestiones' })).toBeNull();
  });

  it('suma por persona en la semana y lo resume', () => {
    const r = extraByMember(
      [
        { memberId: 'a', minutes: 15, doneOn: '2027-03-01', title: 'Cita' },
        { memberId: 'a', minutes: 30, doneOn: '2027-03-02', title: 'Menú' },
        { memberId: 'b', minutes: 5, doneOn: '2027-02-20', title: 'Fuera' },
      ],
      '2027-03-01',
      '2027-03-07',
    );
    expect(r.get('a')).toEqual({ minutes: 45, titles: ['Cita', 'Menú'] });
    expect(r.has('b')).toBe(false);
    expect(titlesLine(['Cita', 'Menú'])).toBe('Cita y Menú');
    expect(titlesLine(['a', 'b', 'c', 'd', 'e'])).toBe('a, b, c y 2 más');
  });
});

describe('modo calma (0.99, QE2)', () => {
  it('«toca desde…» en lugar de «vencida hace…»', () => {
    expect(overdueText(4, false)).toBe('Vencida hace 4 días');
    expect(overdueText(1, false)).toBe('Vencida ayer');
    // 2027-03-04 es jueves.
    expect(overdueText(4, true, '2027-03-08', '2027-03-04')).toBe('Toca desde el jueves');
    expect(overdueText(1, true)).toBe('Toca desde ayer');
    expect(pastDay('2027-02-20', '2027-03-08')).toBe('el 20 feb');
  });
});
