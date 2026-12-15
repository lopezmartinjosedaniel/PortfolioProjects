import { isHorizontalSwipe, swipeAction, swipeOffset, swipeThreshold } from '../swipe';

describe('gestos en las filas', () => {
  const both = { done: true, postpone: true };

  it('el umbral es un tercio de la fila, con límites', () => {
    expect(swipeThreshold(360)).toBe(120);
    expect(swipeThreshold(150)).toBe(80);
    expect(swipeThreshold(900)).toBe(140);
  });

  it('solo cuenta un arrastre claramente de lado', () => {
    expect(isHorizontalSwipe(20, 5)).toBe(true);
    expect(isHorizontalSwipe(20, 15)).toBe(false);
    expect(isHorizontalSwipe(8, 0)).toBe(false);
  });

  it('derecha = hecha, izquierda = aplazar, corto = nada', () => {
    expect(swipeAction(130, 360, both)).toBe('done');
    expect(swipeAction(-130, 360, both)).toBe('postpone');
    expect(swipeAction(100, 360, both)).toBeNull();
    expect(swipeAction(-130, 360, { done: true, postpone: false })).toBeNull();
  });

  it('hacia donde no hay acción, la fila apenas se mueve', () => {
    expect(swipeOffset(-60, { done: true, postpone: false })).toBe(-10);
    expect(swipeOffset(60, both)).toBe(60);
  });
});
