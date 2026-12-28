import { MAX_STREAK, pickAssignee } from '../rotation';

const loads = new Map([
  ['a', 100],
  ['b', 105],
]);
const none = new Map<string, string>();

describe('desempate del reparto (0.84)', () => {
  it('sin contexto, como antes: quien la hizo hace más tiempo', () => {
    expect(pickAssignee(['a', 'b'], loads, new Map([['a', '2026-12-01']]))).toBe('b');
  });

  it('la carga manda fuera del margen del 15 %', () => {
    const far = new Map([
      ['a', 100],
      ['b', 200],
    ]);
    expect(
      pickAssignee(['a', 'b'], far, none, new Map(), { roomCounts: new Map([['b', 9]]) }),
    ).toBe('a');
  });

  it('habitación habitual (RA4): quien más tareas tiene allí', () => {
    expect(
      pickAssignee(['a', 'b'], loads, none, new Map(), { roomCounts: new Map([['b', 3]]) }),
    ).toBe('b');
  });

  it('la rotación gana a la habitación: tras 3 veces seguidas, pasa a otra persona', () => {
    expect(
      pickAssignee(['a', 'b'], loads, none, new Map(), {
        roomCounts: new Map([['b', 3]]),
        streak: { memberId: 'b', count: MAX_STREAK },
      }),
    ).toBe('a');
  });

  it('rutina (RA6): ese día, antes quien está en casa', () => {
    expect(
      pickAssignee(['a', 'b'], loads, none, new Map(), {
        awayFromHome: new Set(['a']),
        roomCounts: new Map([['a', 5]]),
      }),
    ).toBe('b');
  });

  it('intensas (RA3): a quien menos minutos intensos lleva', () => {
    expect(
      pickAssignee(['a', 'b'], loads, none, new Map(), {
        heavyMinutes: new Map([
          ['a', 90],
          ['b', 0],
        ]),
      }),
    ).toBe('b');
  });

  it('encadenada antes que habitación', () => {
    expect(
      pickAssignee(['a', 'b'], loads, none, new Map(), {
        chain: new Map([['a', 1]]),
        roomToday: new Map([['b', 2]]),
      }),
    ).toBe('a');
  });
});
