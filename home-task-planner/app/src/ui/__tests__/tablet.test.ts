import { layoutClass, tabBarOnSide, tabUsesTwoPanes } from '../layout';
import { locksPortrait } from '../OrientationBridge';
import { isPaneRoute } from '../paneRoutes';

jest.mock('expo-screen-orientation', () => ({
  lockAsync: jest.fn(() => Promise.resolve()),
  unlockAsync: jest.fn(() => Promise.resolve()),
  OrientationLock: { PORTRAIT_UP: 1 },
}));

describe('tablet (0.110, PL2 A)', () => {
  it('el móvil sigue en vertical; la tablet y el plegable abierto giran', () => {
    expect(locksPortrait(412, 915)).toBe(true);
    expect(locksPortrait(915, 412)).toBe(true);
    expect(locksPortrait(800, 1280)).toBe(false);
    expect(locksPortrait(1280, 800)).toBe(false);
  });

  it('la barra va al lado desde 600 dp y Hogar va en dos paneles en horizontal', () => {
    expect(tabBarOnSide(layoutClass(412))).toBe(false);
    expect(tabBarOnSide(layoutClass(700))).toBe(true);
    expect(tabUsesTwoPanes(layoutClass(1280), 'hogar')).toBe(true);
    expect(tabUsesTwoPanes(layoutClass(700), 'hogar')).toBe(false);
  });

  it('solo se abren al lado las pantallas que no vuelven atrás al guardar', () => {
    expect(isPaneRoute('/gastos')).toBe(true);
    expect(isPaneRoute('/privacidad')).toBe(true);
    expect(isPaneRoute('/reportar')).toBe(false);
    expect(isPaneRoute('/ritmo')).toBe(false);
  });
});
