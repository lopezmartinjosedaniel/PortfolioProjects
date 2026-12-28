import {
  canThank,
  newThanks,
  parseThanks,
  thanksKey,
  thanksSummary,
  toggleThanks,
} from '../thanks';

describe('dar las gracias (0.92, QB4)', () => {
  it('guarda una lista sin repetidos y la limpia', () => {
    const one = toggleThanks(null, 'ana', true);
    expect(parseThanks(one)).toEqual(['ana']);
    expect(parseThanks(toggleThanks(one, 'ana', true))).toEqual(['ana']);
    expect(toggleThanks(one, 'ana', false)).toBeNull();
    expect(parseThanks('["a","a","x y",3]')).toEqual(['a']);
    expect(parseThanks('{roto')).toEqual([]);
  });

  it('no se da las gracias a sí misma', () => {
    expect(canThank(['luis'], 'ana')).toBe(true);
    expect(canThank(['ana'], 'ana')).toBe(false);
    expect(canThank(['ana', 'luis'], 'ana')).toBe(false);
    expect(canThank([], 'ana')).toBe(false);
  });

  it('avisa solo de lo nuevo y nunca de las propias', () => {
    const records = [{ completionId: 'c1', taskTitle: 'Fregar', thanks: ['ana', 'luis'] }];
    expect(newThanks(records, 'luis', new Set()).map((x) => x.fromId)).toEqual(['ana']);
    expect(newThanks(records, 'luis', new Set([thanksKey('c1', 'ana')]))).toEqual([]);
  });

  it('resume la semana', () => {
    expect(thanksSummary([])).toBeNull();
    expect(thanksSummary([{ taskTitle: 'Fregar' }])).toBe('1 gracias esta semana, por «Fregar».');
    expect(
      thanksSummary([{ taskTitle: 'Fregar' }, { taskTitle: 'Fregar' }, { taskTitle: 'Tender' }]),
    ).toBe('3 gracias esta semana, la mayoría por «Fregar».');
  });
});
