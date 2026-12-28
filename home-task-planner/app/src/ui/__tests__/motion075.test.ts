import { breathes } from '../HeaderMascot';
import { ENTER_STEP_MS, ENTER_WINDOW_MS, enterDelay } from '../Enter';
import { streakRose } from '../DayHero';

describe('animaciones de la 0.75', () => {
  it('entrada escalonada: una fila tras otra, solo al abrir la pantalla', () => {
    expect(enterDelay(0, 1000, 1000)).toBe(0);
    expect(enterDelay(3, 1000, 1200)).toBe(3 * ENTER_STEP_MS);
    // Desde la novena, todas a la vez.
    expect(enterDelay(30, 1000, 1000)).toBe(8 * ENTER_STEP_MS);
    // Lo que llega después aparece sin moverse.
    expect(enterDelay(0, 1000, 1001 + ENTER_WINDOW_MS)).toBeNull();
  });

  it('la racha celebra solo cuando sube (no al abrir ni al bajar)', () => {
    expect(streakRose(null, 5)).toBe(false);
    expect(streakRose(4, 5)).toBe(true);
    expect(streakRose(5, 4)).toBe(false);
    expect(streakRose(5, 5)).toBe(false);
    expect(streakRose(0, 1)).toBe(false);
  });

  it('Hogarín respira solo con animaciones y sin ahorro de batería', () => {
    expect(breathes(false, false)).toBe(true);
    expect(breathes(true, false)).toBe(false);
    expect(breathes(false, true)).toBe(false);
  });
});
