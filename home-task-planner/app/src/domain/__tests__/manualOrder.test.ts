import {
  applyOrder,
  dropIndex,
  mergeOrder,
  moveItem,
  orderValue,
  parseOrder,
} from '../manualOrder';

const t = (id: string) => ({ id });

describe('«Mi orden» de Hoy (0.92, QB1)', () => {
  it('ordena según lo guardado y lo nuevo va al final', () => {
    const items = ['a', 'b', 'c', 'nuevo'].map(t);
    expect(applyOrder(items, ['c', 'a', 'b']).map((x) => x.id)).toEqual(['c', 'a', 'b', 'nuevo']);
    expect(applyOrder(items, []).map((x) => x.id)).toEqual(['a', 'b', 'c', 'nuevo']);
  });

  it('mover, soltar y guardar sin perder lo que hoy no sale', () => {
    expect(moveItem(['a', 'b', 'c'], 0, 2)).toEqual(['b', 'c', 'a']);
    expect(moveItem(['a', 'b', 'c'], 2, 0)).toEqual(['c', 'a', 'b']);
    expect(dropIndex(0, 125, 60, 5)).toBe(2);
    expect(dropIndex(3, -500, 60, 5)).toBe(0);
    expect(dropIndex(1, 9999, 60, 5)).toBe(4);
    expect(mergeOrder(['x', 'a', 'y', 'b'], ['b', 'a'])).toEqual(['b', 'a', 'x', 'y']);
  });

  it('lee y guarda el ajuste sin romperse con basura', () => {
    expect(parseOrder(orderValue(['a', 'b']))).toEqual(['a', 'b']);
    expect(parseOrder('no es json')).toEqual([]);
    expect(parseOrder('[1,"a"]')).toEqual(['a']);
    expect(orderValue([])).toBeNull();
  });
});
