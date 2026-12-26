import { canChain, chainDescendants, chainOptionsFor, validAfterDays } from '../chains';
import { chainedDue } from '../schedule';

const links = [
  { id: 'a', afterTaskId: null, oneOff: false },
  { id: 'b', afterTaskId: 'a', oneOff: false },
  { id: 'c', afterTaskId: 'b', oneOff: false },
  { id: 'x', afterTaskId: null, oneOff: true },
];

describe('cadenas', () => {
  it('descendientes y ciclos', () => {
    expect([...chainDescendants(links, 'a')].sort()).toEqual(['b', 'c']);
    expect(canChain(links, 'a', 'c')).toBe(false);
    expect(canChain(links, 'c', 'a')).toBe(true);
    expect(canChain(links, 'a', 'a')).toBe(false);
    expect(canChain(links, null, 'zzz')).toBe(false);
  });

  it('opciones: ni ella, ni las de detrás, ni puntuales', () => {
    expect(chainOptionsFor(links, 'a').map((t) => t.id)).toEqual([]);
    expect(chainOptionsFor(links, 'c').map((t) => t.id)).toEqual(['a', 'b']);
    expect(chainOptionsFor(links, null).map((t) => t.id)).toEqual(['a', 'b', 'c']);
  });

  it('espera válida', () => {
    expect(validAfterDays(0)).toBe(true);
    expect(validAfterDays(60)).toBe(true);
    expect(validAfterDays(61)).toBe(false);
    expect(validAfterDays(1.5)).toBe(false);
  });
});

describe('chainedDue', () => {
  const today = '2026-12-07';
  it('hecha la anterior y no la dependiente: N días después', () => {
    expect(
      chainedDue({
        afterDays: 2,
        previousLastDone: '2026-12-05',
        previousDue: '2026-12-12',
        lastDone: '2026-12-01',
        today,
      }),
    ).toEqual({ due: '2026-12-07', waiting: false });
  });
  it('en espera: desde la próxima de la anterior, nunca hoy', () => {
    expect(
      chainedDue({
        afterDays: 1,
        previousLastDone: '2026-12-05',
        previousDue: '2026-12-12',
        lastDone: '2026-12-06',
        today,
      }),
    ).toEqual({ due: '2026-12-13', waiting: true });
    expect(
      chainedDue({
        afterDays: 0,
        previousLastDone: null,
        previousDue: today,
        lastDone: null,
        today,
      }),
    ).toEqual({ due: '2026-12-08', waiting: true });
  });
});
