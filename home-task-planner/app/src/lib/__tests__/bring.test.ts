import { Linking } from 'react-native';

import { BRING_PACKAGE, isShoppingTask, openBring } from '../bring';

const mockOpenApplication = jest.fn();
jest.mock('expo-intent-launcher', () => ({
  openApplication: (pkg: string) => mockOpenApplication(pkg),
}));

describe('Bring!', () => {
  it('reconoce las tareas de compra por el título', () => {
    for (const t of ['Hacer la compra', 'Comprar bombillas', 'Ir al súper', 'compras de Navidad']) {
      expect(isShoppingTask(t)).toBe(true);
    }
    for (const t of ['Fregar', 'Limpiar el comprador', 'Supervisar']) {
      expect(isShoppingTask(t)).toBe(false);
    }
  });

  it('abre la app si está instalada', async () => {
    mockOpenApplication.mockImplementation(() => undefined);
    await expect(openBring()).resolves.toBe('app');
    expect(mockOpenApplication).toHaveBeenCalledWith(BRING_PACKAGE);
  });

  it('sin la app, abre su ficha en Google Play', async () => {
    mockOpenApplication.mockImplementation(() => {
      throw new Error('PackageNotFound');
    });
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    await expect(openBring()).resolves.toBe('store');
    expect(open).toHaveBeenCalledWith(`market://details?id=${BRING_PACKAGE}`);
  });
});
