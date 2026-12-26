import {
  isHorizontalSwipe,
  inSheetZone,
  isSheetDrag,
  sheetDismiss,
  sheetOffset,
  swipeAction,
  swipeOffset,
  swipeThreshold,
} from '../swipe';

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

describe('deslizar una hoja hacia abajo', () => {
  it('solo cuenta un arrastre claramente hacia abajo', () => {
    expect(isSheetDrag(0, 20)).toBe(true);
    expect(isSheetDrag(30, 20)).toBe(false);
    expect(isSheetDrag(0, -20)).toBe(false);
    expect(isSheetDrag(0, 5)).toBe(false);
  });

  it('baja libre y sube con resistencia', () => {
    expect(sheetOffset(90)).toBe(90);
    expect(sheetOffset(-60)).toBe(-10);
  });

  it('se cierra pasado un tercio de su altura o con un gesto rápido', () => {
    expect(sheetDismiss(150, 0.1, 400)).toBe(true);
    expect(sheetDismiss(100, 0.1, 400)).toBe(false);
    // En hojas bajas, al menos 80 dp.
    expect(sheetDismiss(70, 0.1, 150)).toBe(false);
    expect(sheetDismiss(40, 1.2, 400)).toBe(true);
    expect(sheetDismiss(10, 2, 400)).toBe(false);
  });
});

describe('franja de arriba de la hoja', () => {
  it('cuenta desde el borde de la hoja hasta la franja', () => {
    expect(inSheetZone(510, 500, 32)).toBe(true);
    expect(inSheetZone(540, 500, 32)).toBe(false);
    expect(inSheetZone(490, 500, 72)).toBe(false);
  });
  it('sin medir la hoja, no hay franja', () => {
    expect(inSheetZone(10, null, 72)).toBe(false);
  });
});
